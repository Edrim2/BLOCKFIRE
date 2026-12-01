// Adicione este bloco em src/cs.js,
// imediatamente antes de: // Texturas por material

// ---------- EXPANSÃO URBANA BLOCKFIRE ----------

const room = (cx, cz, w, d, h, wall, floor, roof = wall) => {
  const t = 0.7;
  const door = 2.6;

  // Piso
  deco(cx, 0.015, cz, w - 0.8, 0.08, d - 0.8, floor);

  // Paredes com entradas
  for (const side of [-1, 1]) {
    solid(
      cx + side * (w - door) / 4,
      cz - d / 2,
      (w - door) / 2,
      h, t, wall
    );

    solid(
      cx + side * (w - door) / 4,
      cz + d / 2,
      (w - door) / 2,
      h, t, wall
    );

    solid(
      cx + side * w / 2,
      cz - d / 4,
      t, h, d / 2 - 1.2, wall
    );

    solid(
      cx + side * w / 2,
      cz + d / 4,
      t, h, d / 2 - 1.2, wall
    );
  }

  // Telhado
  deco(cx, h + 0.18, cz, w + 0.8, 0.35, d + 0.8, roof);

  // Detalhes externos
  for (const side of [-1, 1]) {
    deco(
      cx + side * (w / 2 + 0.08),
      h * 0.62,
      cz,
      0.12, 0.9, 3.2,
      METAL
    );

    deco(
      cx + side * (w / 2 + 0.1),
      h + 0.55,
      cz,
      0.18, 0.18, d + 0.5,
      TIJOLO
    );
  }

  // Coberturas internas
  solid(cx - 2.5, cz + 1.8, 2.4, 1.25, 1.4, MADEIRA);
  solid(cx + 2.2, cz - 1.8, 2.0, 1.0, 1.2, METAL);
};

// EDIFÍCIOS
room(-60, 18, 13, 15, 5.8, GESSO, 0xbca77e, ARENITO_ESCURO);
room(60, 18, 13, 15, 5.8, ARENITO, 0xbca77e, TIJOLO);
room(-60, -55, 12, 12, 5.6, TIJOLO, 0x9d8b6d, ARENITO_ESCURO);
room(60, -55, 12, 12, 5.6, GESSO, 0xbca77e, ARENITO_ESCURO);

// MERCADO URBANO
for (let i = 0; i < 4; i++) {
  const x = -22 + i * 14;

  solid(x, 34, 4.2, 1.25, 2.2, MADEIRA);

  deco(
    x, 3.0, 34,
    4.8, 0.22, 2.8,
    i % 2 ? ACCENT_A : ACCENT_B
  );

  solid(x, 37.2, 0.18, 2.0, 0.18, METAL, false);
}

// VEÍCULOS ABANDONADOS
const vehicle = (x, z, color) => {
  solid(x, z, 4.8, 1.25, 2.3, color);

  deco(x, 1.9, z, 2.6, 0.85, 1.9, GESSO);

  for (const dx of [-1.55, 1.55]) {
    for (const dz of [-1.15, 1.15]) {
      solid(
        x + dx, z + dz,
        0.65, 0.65, 0.35,
        0x242a30
      );
    }
  }
};

vehicle(-20, 52, METAL);
vehicle(22, -52, TIJOLO);

// BARREIRAS E MUROS
solid(-30, 48, 10, 1.35, 0.65, GESSO);
solid(32, 46, 0.65, 1.35, 9, GESSO);

solid(-31, -48, 9, 1.2, 0.65, ARENITO_ESCURO);
solid(31, -46, 0.65, 1.2, 8, ARENITO_ESCURO);

// CAIXAS DE COBERTURA
for (const [x, z] of [
  [-8, 38],
  [8, 38],
  [-8, -42],
  [8, -42]
]) {
  solid(x, z, 2.2, 1.1, 2.2, MADEIRA);

  deco(
    x, 1.18, z,
    2.35, 0.12, 2.35,
    0x6f5134
  );
}
