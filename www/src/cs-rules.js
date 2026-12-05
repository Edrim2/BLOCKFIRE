// Regras puras do modo CS: economia, loja, dano com colete, bomba e rodada.
// Fica sem DOM e sem Three.js de propósito, para poder ser testado no Node.
// Valores inspirados no CS:GO/CS2 (dinheiro, bônus de derrota, tempos).

export const MAX_MONEY = 16000;
export const START_MONEY = 800;

// Tempos (segundos)
export const TIMES = {
  warmup: 8,
  freeze: 15,      // compra + congelamento (ninguém se move)
  round: 95,
  post: 5,         // placar da rodada
  plant: 3.2,
  defuse: 10,      // sem kit
  defuseKit: 5,    // com kit
  bomb: 40
};

// Recompensas de abate por arma (CS:GO)
export const KILL_REWARD = {
  knife: 1500,
  sniper: 100,
  smg: 600,
  shotgun: 900,
  pistol: 300,
  rifle: 300,
  grenade: 300
};

// Bônus de rodada
export const ROUND_REWARD = {
  winElimination: 1600,
  winBomb: 1800,
  winDefuse: 1800,
  winTime: 1500,
  plant: 300,      // T mesmo perdendo a rodada
  defuse: 300      // CT que desarmou
};

// Escada de derrota: +1 derrota seguida sobe um degrau
export const LOSS_LADDER = [1400, 1900, 2400, 2900, 3400];

// Loja: id, nome, preço, tipo e o índice da arma em weapons.js (-1 = utilitário)
export const SHOP_ITEMS = [
  { id: 'pistol',   name: 'PISTOLA',     price: 0,    kind: 'weapon', idx: 0 },
  { id: 'smg',      name: 'SMG',         price: 1250, kind: 'weapon', idx: 4 },
  { id: 'shotgun',  name: 'ESPINGARDA',  price: 1200, kind: 'weapon', idx: 2 },
  { id: 'rifle',    name: 'RIFLE',       price: 2700, kind: 'weapon', idx: 1 },
  { id: 'sniper',   name: 'SNIPER',      price: 4750, kind: 'weapon', idx: 5 },
  { id: 'm59',      name: 'KONGSBERG M59', price: 5100, kind: 'weapon', idx: 13 },
  { id: 'kevlar',   name: 'COLETE',      price: 650,  kind: 'armor' },
  { id: 'helmet',   name: 'CAPACETE',    price: 350,  kind: 'helmet' },
  { id: 'kit',      name: 'KIT DESARME', price: 400,  kind: 'kit' },
  { id: 'he',       name: 'GRANADA HE',  price: 300,  kind: 'nade', nade: 'he' },
  { id: 'flash',    name: 'FLASHBANG',   price: 200,  kind: 'nade', nade: 'flash' },
  { id: 'smoke',    name: 'SMOKE',       price: 300,  kind: 'nade', nade: 'smoke' },
  { id: 'molotov',  name: 'MOLOTOV',     price: 400,  kind: 'nade', nade: 'molotov' }
];

export const findItem = (id) => SHOP_ITEMS.find((i) => i.id === id) || null;

// Dano por arma (o weapons.js tem os mesmos valores; aqui é para os testes e regras)
export const WEAPON_DAMAGE = {
  pistol: 40, rifle: 30, shotgun: 22, smg: 18, sniper: 100, m59: 92, grenade: 80
};

// Multiplicadores de dano na cabeça
export const HEADSHOT_MULT = 4;

export const createEconomy = (money = START_MONEY) => ({
  money,
  lossStreak: 0,
  add(value) {
    this.money = Math.max(0, Math.min(MAX_MONEY, this.money + value));
    return this.money;
  },
  spend(value) {
    if (value > this.money) return false;
    this.money -= value;
    return true;
  },
  reset() {
    this.money = START_MONEY;
    this.lossStreak = 0;
  }
});

// Quanto o time perdedor recebe nesta derrota (sobe a cada derrota seguida)
export function lossBonus(streak) {
  const i = Math.max(0, Math.min(LOSS_LADDER.length - 1, streak));
  return LOSS_LADDER[i];
}

// Recompensa de fim de rodada. reason: 'elim' | 'bomb' | 'defuse' | 'time'
export function roundReward(winner, reason, lossStreak = 0) {
  if (winner === 'T') {
    if (reason === 'elim') return ROUND_REWARD.winElimination;
    if (reason === 'bomb') return ROUND_REWARD.winBomb;
    if (reason === 'defuse') return LOSS_LADDER[Math.min(lossStreak, LOSS_LADDER.length - 1)];
    return ROUND_REWARD.winTime;
  }
  if (reason === 'elim') return ROUND_REWARD.winElimination;
  if (reason === 'defuse') return ROUND_REWARD.winDefuse;
  if (reason === 'bomb') return LOSS_LADDER[Math.min(lossStreak, LOSS_LADDER.length - 1)];
  return ROUND_REWARD.winTime;
}

// Um item da loja pode ser comprado? (dinheiro e repetição)
export function canBuy(eco, item, owned = {}) {
  if (!item) return false;
  if (eco.money < item.price) return false;
  if (item.kind === 'armor' && owned.armor > 0) return false;
  if (item.kind === 'helmet' && owned.helmet) return false;
  if (item.kind === 'kit' && owned.kit) return false;
  if (item.kind === 'weapon' && owned.weapons && owned.weapons.has(item.id)) return false;
  if (item.kind === 'nade' && (owned.nades?.[item.nade] ?? 0) >= 2) return false;
  return true;
}

// Dano com colete/capacete. Devolve vida e colete restantes.
// Colete reduz o dano no corpo; capacete protege a cabeça.
export function applyDamage(stats, damage, { headshot = false } = {}) {
  let hp = stats.hp;
  let armor = stats.armor || 0;
  const helmet = !!stats.helmet;
  let dmg = damage;

  if (headshot) dmg *= HEADSHOT_MULT;

  const protectedHead = headshot ? helmet : true;
  const protectedBody = armor > 0;

  if (protectedHead && protectedBody) {
    // Metade do dano vai para o colete, metade para a vida
    const toArmor = dmg * 0.5;
    const toHealth = dmg * 0.5;
    const absorbed = Math.min(armor, toArmor);
    armor -= absorbed;
    hp -= toHealth + (toArmor - absorbed);
    if (helmet && headshot) armor = Math.max(0, armor - dmg * 0.3);
  } else if (protectedBody) {
    // Só colete: cabeça desprotegida leva o dano cheio
    if (headshot) {
      hp -= dmg;
    } else {
      const absorbed = Math.min(armor, dmg * 0.5);
      armor -= absorbed;
      hp -= dmg - absorbed;
    }
  } else {
    hp -= dmg;
  }

  if (armor < 0) armor = 0;
  hp = Math.max(0, hp);
  return { hp, armor: Math.round(armor), dead: hp <= 0 };
}

// Tempo de desarme (o kit acelera, como no CS)
export function defuseDuration(hasKit) {
  return hasKit ? TIMES.defuseKit : TIMES.defuse;
}

// Intervalo entre bipes da bomba: começa lento e acelera perto do fim
export function beepInterval(remaining) {
  const t = Math.max(0, Math.min(TIMES.bomb, remaining));
  return Math.max(0.1, Math.min(1.1, t / 36));
}

// Fim da rodada por si só? Devolve 'T', 'CT' ou null.
export function roundOutcome({ tAlive, ctAlive, planted, bombT, defused, timeLeft }) {
  if (defused) return 'CT';
  if (planted && bombT <= 0) return 'T';
  // Sem CT vivo a rodada é dos T (mesmo com a bomba plantada)
  if (ctAlive <= 0) return 'T';
  // Sem T vivo, a bomba plantada ainda pode explodir: os CT precisam desarmar
  if (tAlive <= 0) return planted ? null : 'CT';
  if (!planted && timeLeft <= 0) return 'CT';
  return null;
}

// Habilidade dos bots: tempo de reação (s) e erro de mira (metros a 20 m)
export const SKILL = {
  facil:   { reaction: 0.85, aim: 0.16, cd: 1.5 },
  medio:   { reaction: 0.55, aim: 0.10, cd: 1.15 },
  dificil: { reaction: 0.32, aim: 0.055, cd: 0.9 },
  insano:  { reaction: 0.18, aim: 0.03, cd: 0.75 }
};

export const skillOf = (name) => SKILL[name] || SKILL.medio;

// Mira do bot: erro cresce com a distância e com o quanto ele está andando
export function botAimError(skillName, distance, moving) {
  const s = skillOf(skillName);
  const base = s.aim * (1 + Math.max(0, distance) / 40);
  return base * (moving ? 1.7 : 1);
}

// Um número de 0 a 1 (sorte) contra a chance de acerto do bot
export function botHits(skillName, distance, moving, roll) {
  const error = botAimError(skillName, distance, moving);
  const chance = Math.max(0.05, Math.min(0.95, 1 - error * 3));
  return roll < chance;
}

// Escolhe o site de ataque de um bot T (um ou dois distraem)
export function planAttack(count) {
  const plan = [];
  for (let i = 0; i < count; i++) {
    plan.push(i < Math.ceil(count / 2) ? 'A' : 'B');
  }
  if (count >= 3) plan[0] = 'B'; // um vai sozinho distrair no outro site
  return plan;
}
