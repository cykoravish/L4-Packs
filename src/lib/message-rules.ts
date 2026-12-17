/** Contact form ke rules, browser aur server dono ke liye. Asli check: db/queries/messages.ts */
export const messageTopics = {
  support: "Help with my account or a download",
  payment: "Payment or refund",
  business: "Business and advertising",
  partnership: "Partnership",
  creator: "Creators and uploads",
  other: "Something else",
} as const;
export type MessageTopic = keyof typeof messageTopics;

export const MESSAGE_MAX = 4000;

export type MessageInput = {
  topic: MessageTopic;
  name: string;
  email: string;
  message: string;
  /** Chhupa hua field: insaan ko dikhta nahi, bot bhar deta hai */
  company?: string;
};
export type MessageResult = { ok: true } | { ok: false; message: string };
