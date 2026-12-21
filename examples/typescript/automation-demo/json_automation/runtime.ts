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
  sendMiniApp(text: string, url: string, button: string): Promise<void>;
  sendMedia(kind: string, url: string, caption: string): Promise<void>;
  sendKeyboard(text: string, buttons: string[]): Promise<void>;
  editMessage(messageId: string, text: string): Promise<void>;
  deleteMessage(messageId: string): Promise<void>;
  pinMessage(messageId: string): Promise<void>;
  sendToChannel(chatId: string, text: string): Promise<void>;
  warnUser(user: User, reason: string): Promise<void>;
  muteUser(user: User, minutes: number): Promise<void>;
  banUser(user: User, reason: string): Promise<void>;
  setRole(user: User, role: string): Promise<void>;
}
