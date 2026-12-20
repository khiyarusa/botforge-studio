// Shared data types and transport contract for the generated bot.
export interface User {
  id: number;
  name: string;
  username: string;
  isAdmin: boolean;
}

export interface Button {
  text: string;
  payload: string;
}

export interface TableRow {
  key: string;
  value: string;
}

export interface IncomingMessage {
  id: string;
  text: string;
  sender: User;
}

export interface SendOptions {
  buttons?: Button[];
  replyTo?: string;
}

export interface Transport {
  sendMessage(text: string, options?: SendOptions): Promise<void>;
}
