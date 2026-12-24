import { accountsEnabled, emailConfig } from "@/server/config";
import { oauthProviders } from "@/server/auth";
import { route } from "@/server/route";

/** What the sign-in page can offer. */
export const GET = route({}, () => ({
  accounts: accountsEnabled(),
  providers: accountsEnabled() ? oauthProviders().map(({ id, name }) => ({ id, name })) : [],
  passwordReset: accountsEnabled() && Boolean(emailConfig()),
}));
