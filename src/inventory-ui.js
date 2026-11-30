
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
      background: '#000c',
      color: '#fff',
      fontFamily: 'Arial, sans-serif',
      pointerEvents: 'auto',
      touchAction: 'none'
    });

    this.root.innerHTML = `
      <div class="bf-inv-panel">
        <header class="bf-inv-header">
          <div>
            <h2>INVENTÁRIO</h2>
            <small id="bf-inv-capacity">0 / 8 ESPAÇOS</small>
          </div>
          <button id="bf-inv-close" type="button">✕</button>
        </header>

        <div id="bf-inv-grid"></div>

        <footer class="bf-inv-footer">
          <span id="bf-inv-backpack">MOCHILA BÁSICA</span>
          <button id="bf-inv-refresh" type="button">ATUALIZAR</button>
        </footer>
      </div>
    `;

    const style = document.createElement('style');

    style.textContent = `
      #bf-inventory,
      #bf-inventory * {
        box-sizing: border-box;
      }

      .bf-inv-panel {
        width: min(430px, 92vw);
        max-height: 88vh;
        overflow-y: auto;
        padding: 20px;
        border: 1px solid #42536a;
        border-radius: 14px;
        background: #101a29;
        box-shadow: 0 20px 60px #000a;
      }

      .bf-inv-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 18px;
      }

      .bf-inv-header h2 {
        margin: 0 0 5px;
        font-size: 19px;
        letter-spacing: 2px;
      }

      .bf-inv-header small {
        color: #9eb0c5;
      }

      #bf-inventory button {
        border: 1px solid #465a73;
        border-radius: 7px;
        padding: 10px 14px;
        background: #1b2b40;
        color: white;
        font-weight: bold;
        cursor: pointer;
        touch-action: manipulation;
      }

      #bf-inventory button:active {
        background: #344d69;
      }

      #bf-inv-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 9px;
      }

      .bf-inv-slot {
        min-height: 82px;
        padding: 8px 4px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 7px;
        border: 1px solid #35465c;
        border-radius: 8px;
        background: #172438;
        text-align: center;
        overflow-wrap: anywhere;
      }

      .bf-inv-slot.empty {
        background: #0d1623;
        border-style: dashed;
        color: #65778d;
      }

      .bf-inv-slot strong {
        font-size: 10px;
      }

      .bf-inv-slot small {
        font-size: 10px;
        color: #a8bbd0;
      }

      .bf-inv-slot span {
        font-size: 22px;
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

      @media (max-width: 380px) {
        #bf-inv-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
      }
    `;

    document.head.appendChild(style);
    document.body.appendChild(this.root);

    this.grid = this.root.querySelector('#bf-inv-grid');
    this.capacityLabel = this.root.querySelector('#bf-inv-capacity');
    this.backpackLabel = this.root.querySelector('#bf-inv-backpack');

    this.closeButton = this.root.querySelector('#bf-inv-close');
    this.refreshButton = this.root.querySelector('#bf-inv-refresh');

    this.closeButton.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.hide();
    });

    this.refreshButton.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.render();
    });

    this.root.addEventListener('pointerdown', e => {
      if (e.target === this.root) {
        this.hide();
      }
    });

    window.addEventListener('keydown', e => {
      if (e.code === 'Escape' && this.visible) {
        e.preventDefault();
        this.hide();
      }
    });

    this.render();
  }

  render() {
    if (!this.grid) return;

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

    this.grid.replaceChildren();

    for (const item of items) {
      const slot = document.createElement('div');
      slot.className = 'bf-inv-slot';

      const icon = document.createElement('span');
      icon.textContent = this.getIcon(item.type);

      const name = document.createElement('strong');
      name.textContent = item.name;

      const quantity = document.createElement('small');
      quantity.textContent = `x${item.quantity}`;

      slot.append(icon, name, quantity);
      this.grid.appendChild(slot);
    }

    for (let i = used; i < capacity; i++) {
      const slot = document.createElement('div');
      slot.className = 'bf-inv-slot empty';

      const icon = document.createElement('span');
      icon.textContent = '＋';

      const label = document.createElement('strong');
      label.textContent = 'VAZIO';

      slot.append(icon, label);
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
