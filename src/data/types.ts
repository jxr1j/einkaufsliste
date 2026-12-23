export interface Family {
  code: string;
  categoryOrder?: string[];
}

export interface Member {
  uid: string;
  name: string;
  joinedAt: number;
}

export interface ShoppingList {
  id: string;
  name: string;
  createdAt: number;
}

export interface ItemFields {
  listId: string;
  name: string;
  qty: string;
  note: string;
  addedBy: string;
  addedByName: string;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

export interface Item extends ItemFields {
  id: string;
}
