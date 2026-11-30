
export class Inventory {
  constructor() {
    this.baseCapacity = 8;
    this.capacity = this.baseCapacity;
    this.items = [];
    this.backpackLevel = 0;

    this.backpacks = {
      pequena: { capacity: 4, level: 1 },
      media: { capacity: 8, level: 2 },
      grande: { capacity: 12, level: 3 }
    };
  }

  get usedSlots() {
    return this.items.reduce(
      (total, item) => total + (item.slots || 1),
      0
    );
  }

  get freeSlots() {
    return Math.max(0, this.capacity - this.usedSlots);
  }

  getItemCount(id) {
    return this.items
      .filter(item => item.id === id)
      .reduce((total, item) => total + item.quantity, 0);
  }

  canAdd(item) {
    if (!item || !item.id || !item.name) return false;

    const quantity = Math.max(1, item.quantity || 1);
    const slots = Math.max(1, item.slots || 1);

    const existing = this.items.find(
      entry => entry.id === item.id && entry.stackable
    );

    if (existing && item.stackable) {
      return true;
    }

    return this.freeSlots >= slots * quantity;
  }

  add(item) {
    if (!item || !item.id || !item.name) return false;

    const quantity = Math.max(1, item.quantity || 1);
    const slots = Math.max(1, item.slots || 1);

    if (item.type === 'mochila') {
      return this.equipBackpack(item.backpack || 'pequena');
    }

    if (item.stackable) {
      const existing = this.items.find(
        entry => entry.id === item.id && entry.stackable
      );

      if (existing) {
        existing.quantity += quantity;
        return true;
      }
    }

    if (this.freeSlots < slots * quantity) {
      return false;
    }

    this.items.push({
      id: item.id,
      name: item.name,
      type: item.type || 'suprimento',
      quantity,
      slots,
      stackable: Boolean(item.stackable),
      description: item.description || ''
    });

    return true;
  }

  remove(id, quantity = 1) {
    const index = this.items.findIndex(item => item.id === id);

    if (index === -1 || quantity <= 0) return false;

    const item = this.items[index];

    if (item.quantity < quantity) return false;

    item.quantity -= quantity;

    if (item.quantity <= 0) {
      this.items.splice(index, 1);
    }

    return true;
  }

  equipBackpack(name) {
    const backpack = this.backpacks[name];

    if (!backpack || backpack.level <= this.backpackLevel) {
      return false;
    }

    this.capacity = this.baseCapacity + backpack.capacity;
    this.backpackLevel = backpack.level;

    return true;
  }

  use(id) {
    const item = this.items.find(entry => entry.id === id);

    if (!item) return null;

    if (!['cura', 'suprimento'].includes(item.type)) {
      return null;
    }

    const usedItem = { ...item, quantity: 1 };

    this.remove(id, 1);

    return usedItem;
  }

  hasWeapon(id) {
    return this.items.some(
      item => item.id === id && item.type === 'arma'
    );
  }

  getAll() {
    return this.items.map(item => ({ ...item }));
  }

  clear() {
    this.items = [];
    this.capacity = this.baseCapacity;
    this.backpackLevel = 0;
  }
}
