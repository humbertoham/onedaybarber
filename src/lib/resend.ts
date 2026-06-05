import { Resend } from "resend";

export const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : ({
      emails: {
        send: async () => {
          throw new Error("Missing RESEND_API_KEY");
        },
      },
    } as unknown as Resend);
