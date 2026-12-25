import { hashPassword, newPassword, newTotpSecret } from "@/server/admin/credentials";

// Makes a new password and authenticator key. Nothing is stored or sent: the
// owner keeps the first two values, and the site needs only the last two.

async function main() {
  const password = newPassword();
  const secret = newTotpSecret();
  const link = `otpauth://totp/Vithana%20Gems:administrator?secret=${secret}&issuer=Vithana%20Gems`;
  console.log(`These values are shown once. Do not share this screen.

1. Save this password in your password manager:

   ${password}

2. In your authenticator app, add an account by typing this key (time-based):

   ${secret.match(/.{4}/g)!.join(" ")}

   Or open this link on the phone: ${link}

3. Put these lines in .env.local, or in the hosting settings for the live site,
   then restart. Every earlier session ends.

ADMIN_PASSWORD_HASH=${await hashPassword(password)}
ADMIN_TOTP_SECRET=${secret}
`);
}

void main();
