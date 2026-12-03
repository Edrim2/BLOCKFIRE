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
