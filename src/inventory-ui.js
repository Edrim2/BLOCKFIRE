
export class InventoryUI {
  constructor(inventory, onVisibilityChange = null) {
    this.inventory = inventory;
    this.visible = false;
    this.onVisibilityChange = onVisibilityChange;

    this.root = document.createElement('div');
    this.root.id = 'bf-inventory';

    Object.assign(this.root.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '900',
      display: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#000b',
      color: 'white',
      fontFamily: 'Arial, sans-serif',
      pointerEvents: 'auto'
    });

    this.root.innerHTML = `
      <div class="bf-inv-panel">
        <header>
          <div>
            <h2>INVENTÁRIO</h2>
            <small id="bf-inv-capacity">0 / 8 ESPAÇOS</small>
          </div>
          <button id="bf-inv-close">✕</button>
        </header>

        <div id="bf-inv-grid"></div>

        <div class="bf-inv-footer">
          <span id="bf-inv-backpack">MOCHILA BÁSICA</span>
          <button id="bf-inv-refresh">ATUALIZAR</button>
        </div>
      </div>
    `;

    const style = document.createElement('style');

    style.textContent = `
      .bf-inv-panel {
        width: min(430px, 92vw);
        max-height: 90vh;
        overflow-y: auto;
        padding: 20px;
        border: 1px solid #42536a;
        border-radius: 12px;
        background: #101a29;
        box-shadow: 0 20px 60px #000a;
      }

      .bf-inv-panel header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 18px;
      }

      .bf-inv-panel h2 {
        margin: 0 0 5px;
        letter-spacing: 2px;
        font-size: 19px;
      }

      .bf-inv-panel small {
        color: #9eb0c5;
      }

      .bf-inv-panel button {
        border: 1px solid #465a73;
        border-radius: 6px;
        padding: 9px 13px;
        background: #1b2b40;
        color: white;
        cursor: pointer;
      }

      #bf-inv-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 9px;
      }

      .bf-inv-slot {
        min-height: 78px;
        padding: 8px 4px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 7px;
        border: 1px solid #35465c;
        border-radius: 7px;
        background: #172438;
        text-align: center;
        overflow-wrap: anywhere;
      }

      .bf-inv-slot.empty {
        background: #0d1623;
        border-style: dashed;
      }

      .bf-inv-slot strong {
        font-size: 10px;
      }

      .bf-inv-slot span {
        font-size: 21px;
      }

      .bf-inv-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 18px;
        gap: 10px;
        font-size: 11px;
        color: #a8bbd0;
      }
    `;

    document.head.appendChild(style);
    document.body.appendChild(this.root);

    this.grid = this.root.querySelector('#bf-inv-grid');
    this.capacityLabel = this.root.querySelector('#bf-inv-capacity');
    this.backpackLabel = this.root.querySelector('#bf-inv-backpack');

    this.root.querySelector('#bf-inv-close')
      .addEventListener('click', () => this.hide());

    this.root.querySelector('#bf-inv-refresh')
      .addEventListener('click', () => this.render());

    this.render();
  }

  render() {
    const items = this.inventory.getAll();
    const capacity = this.inventory.capacity;
    const used = this.inventory.usedSlots;

    this.capacityLabel.textContent =
      `${used} / ${capacity} ESPAÇOS`;

    const backpackNames = [
      'MOCHILA BÁSICA',
      'MOCHILA PEQUENA',
      'MOCHILA MÉDIA',
      'MOCHILA GRANDE'
    ];

    this.backpackLabel.textContent =
      backpackNames[this.inventory.backpackLevel] || 'MOCHILA';

    this.grid.innerHTML = '';

    for (const item of items) {
      const slot = document.createElement('div');
      slot.className = 'bf-inv-slot';

      const icon = this.getIcon(item.type);

      slot.innerHTML = `
        <span>${icon}</span>
        <strong></strong>
        <small></small>
      `;

      slot.querySelector('strong').textContent = item.name;
      slot.querySelector('small').textContent = `x${item.quantity}`;

      this.grid.appendChild(slot);
    }

    for (let i = used; i < capacity; i++) {
      const slot = document.createElement('div');
      slot.className = 'bf-inv-slot empty';
      slot.innerHTML = '<span>＋</span><strong>VAZIO</strong>';
      this.grid.appendChild(slot);
    }
  }

  getIcon(type) {
    const icons = {
      arma: '🔫',
      municao: '📦',
      cura: '🩹',
      mochila: '🎒',
      suprimento: '🧰'
    };

    return icons[type] || '📦';
  }

  show() {
    if (this.visible) return;

    this.render();
    this.visible = true;
    this.root.style.display = 'flex';
    this.onVisibilityChange?.(true);
  }

  hide() {
    if (!this.visible) return;

    this.visible = false;
    this.root.style.display = 'none';
    this.onVisibilityChange?.(false);
  }

  toggle() {
    if (this.visible) {
      this.hide();
    } else {
      this.show();
    }
  }
}
