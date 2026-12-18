/** Shapes shared by the table QR app (browser) and its server actions. */

export type ItemStatus = "queued" | "cooking" | "ready" | "served";
export type OrderStatus =
  | "placed" | "accepted" | "preparing" | "ready" | "served" | "picked_up"
  | "out_for_delivery" | "completed" | "rejected" | "cancelled";
export type ServiceKind = "waiter" | "water" | "tissues" | "bill";

export type TableGuest = { id: string; name: string; color: string; isMe: boolean };

export type TableCartLine = {
  id: number;
  guestId: string;
  itemId: number;
  name: string;
  image: string | null;
  details: string;
  note: string | null;
  quantity: number;
  unitPrice: number;
  available: boolean;
};

export type TableOrder = {
  id: string;
  code: string;
  status: OrderStatus;
  etaMinutes: number | null;
  createdAt: string;
  items: { id: number; name: string; quantity: number; details: string; status: ItemStatus; station: string | null }[];
  total: number;
};

export type TableState =
  | { joined: false; table: { number: number; area: string | null } }
  | {
      joined: true;
      table: { number: number; area: string | null };
      me: { id: string; name: string; color: string; verified: boolean; lockedUntil: string | null };
      guests: TableGuest[];
      cart: TableCartLine[];
      orders: TableOrder[];
      openRequests: ServiceKind[];
      wifi: { ssid: string; password: string; security: string } | null;
    };
