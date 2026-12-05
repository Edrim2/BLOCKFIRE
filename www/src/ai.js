// Shared navigation/steering core used by hostile AI in Survival, CS, Squad and Zombies.
// It is intentionally independent of a specific character rig or game mode.

export class AIPathing {
  static blocked(x, z, colliders, radius = 0.38, feetY = 0, height = 1.8) {
    for (const c of colliders || []) {
      if (x + radius <= c.minX || x - radius >= c.maxX ||
          z + radius <= c.minZ || z - radius >= c.maxZ) continue;
      const bottom = Number.isFinite(c.bottom) ? c.bottom : 0;
      const top = Number.isFinite(c.top) ? c.top : Infinity;
      if (top <= feetY + 0.04 || bottom >= feetY + height - 0.04) continue;
      return true;
    }
    return false;
  }

  static steer(position, target, colliders, options = {}) {
    const radius = options.radius ?? 0.38;
    const feetY = options.feetY ?? 0;
    const height = options.height ?? 1.8;
    const bounds = options.bounds ?? null;
    const preference = options.preference ?? 1;
    const dx = target.x - position.x;
    const dz = target.z - position.z;
    const length = Math.hypot(dx, dz) || 1;
    const base = Math.atan2(dz, dx);
    const offsets = [0, 0.28, -0.28, 0.55, -0.55, 0.88, -0.88, 1.22, -1.22, 1.62, -1.62, 2.1, -2.1, Math.PI];
    const lookAhead = Math.max(1.1, Math.min(2.8, length * 0.28));
    let best = null;
    let bestScore = Infinity;

    for (const offset of offsets) {
      const angle = base + offset;
      const vx = Math.cos(angle);
      const vz = Math.sin(angle);
      const px = position.x + vx * lookAhead;
      const pz = position.z + vz * lookAhead;
      if (bounds && (px < bounds.minX || px > bounds.maxX || pz < bounds.minZ || pz > bounds.maxZ)) continue;
      if (this.blocked(px, pz, colliders, radius, feetY, height)) continue;
      const goalDistance = Math.hypot(target.x - px, target.z - pz);
      const turnCost = Math.abs(offset) * (preference === 1 ? 0.30 : 0.18);
      const score = goalDistance + turnCost;
      if (score < bestScore) {
        bestScore = score;
        best = { x: vx, z: vz };
      }
    }

    return best || { x: dx / length, z: dz / length };
  }


  // A* route search for agents that are boxed in by walls or need to take an alternate corridor.
  // It is used on demand (not every frame) by agents with a route cache.
  static findPath(position, target, colliders, options = {}) {
    const cell = Math.max(0.8, options.cellSize ?? 1.35);
    const radius = options.radius ?? 0.38;
    const feetY = options.feetY ?? 0;
    const height = options.height ?? 1.8;
    const bounds = options.bounds || {
      minX: Math.min(position.x, target.x) - 12,
      maxX: Math.max(position.x, target.x) + 12,
      minZ: Math.min(position.z, target.z) - 12,
      maxZ: Math.max(position.z, target.z) + 12
    };
    const minX = Math.floor(bounds.minX / cell) * cell;
    const minZ = Math.floor(bounds.minZ / cell) * cell;
    const toGrid = (x, z) => ({ x: Math.round((x - minX) / cell), z: Math.round((z - minZ) / cell) });
    const toWorld = (node) => ({ x: minX + node.x * cell, z: minZ + node.z * cell });
    const start = toGrid(position.x, position.z);
    let goal = toGrid(target.x, target.z);
    const maxX = Math.ceil((bounds.maxX - minX) / cell);
    const maxZ = Math.ceil((bounds.maxZ - minZ) / cell);
    const key = (n) => `${n.x},${n.z}`;
    const inside = (n) => n.x >= 0 && n.z >= 0 && n.x <= maxX && n.z <= maxZ;
    const isBlocked = (n) => {
      const p = toWorld(n);
      return this.blocked(p.x, p.z, colliders, radius, feetY, height);
    };

    // If the target is embedded in a collider, select the closest reachable cell around it.
    if (!inside(goal) || isBlocked(goal)) {
      let replacement = null;
      for (let r = 1; r <= 5 && !replacement; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const candidate = { x: goal.x + dx, z: goal.z + dz };
          if (!inside(candidate) && !isBlocked(candidate)) continue;
          if (inside(candidate) && !isBlocked(candidate)) {
            replacement = candidate;
            break;
          }
        }
      }
      if (replacement) goal = replacement;
      else return null;
    }

    const directions = [
      [1,0,1],[-1,0,1],[0,1,1],[0,-1,1],
      [1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]
    ];
    const heuristic = (a,b) => {
      const dx=Math.abs(a.x-b.x), dz=Math.abs(a.z-b.z);
      return Math.max(dx,dz)+(Math.SQRT2-1)*Math.min(dx,dz);
    };
    const startKey = key(start), goalKey = key(goal);
    const open = [{ node: start, g: 0, f: heuristic(start, goal) }];
    const cameFrom = new Map();
    const gScore = new Map([[startKey, 0]]);
    const closed = new Set();
    let found = false;
    let iterations = 0;

    while (open.length && iterations++ < 1500) {
      open.sort((a,b) => a.f - b.f);
      const current = open.shift();
      const currentKey = key(current.node);
      if (closed.has(currentKey)) continue;
      if (currentKey === goalKey) { found = true; break; }
      closed.add(currentKey);

      for (const [dx,dz,cost] of directions) {
        const next = { x: current.node.x + dx, z: current.node.z + dz };
        if (!inside(next) || closed.has(key(next))) continue;
        if (isBlocked(next)) continue;
        // Prevent diagonal corner-cutting through two touching walls.
        if (dx && dz && (isBlocked({x:current.node.x+dx,z:current.node.z}) || isBlocked({x:current.node.x,z:current.node.z+dz}))) continue;
        const nextKey = key(next);
        const tentative = current.g + cost;
        if (tentative >= (gScore.get(nextKey) ?? Infinity)) continue;
        cameFrom.set(nextKey, current.node);
        gScore.set(nextKey, tentative);
        open.push({ node: next, g: tentative, f: tentative + heuristic(next, goal) });
      }
    }
    if (!found) return null;
    const path = [goal];
    let cursor = goal;
    while (key(cursor) !== startKey) {
      cursor = cameFrom.get(key(cursor));
      if (!cursor) return null;
      path.push(cursor);
    }
    path.reverse();
    const result = path.map(toWorld);
    result[0] = { x: position.x, z: position.z };
    result[result.length - 1] = { x: target.x, z: target.z };
    return result;
  }

  static moveTowards(position, target, distance, colliders, options = {}) {
    const dx = target.x - position.x;
    const dz = target.z - position.z;
    const remaining = Math.hypot(dx, dz);
    if (remaining < 0.001 || distance <= 0) return false;
    const step = Math.min(remaining, distance);
    const direction = this.steer(position, target, colliders, options);
    return this.move(position, direction.x * step, direction.z * step, colliders, options);
  }

  static move(position, dx, dz, colliders, options = {}) {
    const radius = options.radius ?? 0.38;
    const feetY = options.feetY ?? 0;
    const height = options.height ?? 1.8;
    const maxStep = options.maxStep ?? 0.18;
    const bounds = options.bounds ?? null;
    const count = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / maxStep));
    const sx = dx / count;
    const sz = dz / count;
    let moved = false;

    for (let i = 0; i < count; i++) {
      let nx = position.x + sx;
      let nz = position.z + sz;
      const bx = this.blocked(nx, position.z, colliders, radius, feetY, height);
      const bz = this.blocked(position.x, nz, colliders, radius, feetY, height);
      if (!bx && (!bounds || (nx >= bounds.minX && nx <= bounds.maxX))) {
        position.x = nx;
        moved = true;
      }
      if (!bz && (!bounds || (nz >= bounds.minZ && nz <= bounds.maxZ))) {
        position.z = nz;
        moved = true;
      }
      if (bx && bz) {
        const side = options.side ?? 1;
        nx = position.x - sz * side;
        nz = position.z + sx * side;
        if (!this.blocked(nx, nz, colliders, radius, feetY, height) &&
            (!bounds || (nx >= bounds.minX && nx <= bounds.maxX && nz >= bounds.minZ && nz <= bounds.maxZ))) {
          position.x = nx;
          position.z = nz;
          moved = true;
        }
      }
    }
    return moved;
  }
}
