import { randomUUID } from "node:crypto";
import { currentUser as getClerkUser } from "@clerk/nextjs/server";
import { getPool } from "@/lib/db";

type LocalUserRow = {
  id: string;
  name: string;
  email: string;
};

export async function resolveClerkUser(): Promise<LocalUserRow | null> {
  const clerkUser = await getClerkUser();

  if (!clerkUser) {
    return null;
  }

  const verifiedEmailAddress =
    clerkUser.emailAddresses.find(
      (address) =>
        address.id === clerkUser.primaryEmailAddressId &&
        address.verification?.status === "verified"
    ) ??
    clerkUser.emailAddresses.find(
      (address) => address.verification?.status === "verified"
    );

  if (!verifiedEmailAddress) {
    throw new Error("A verified email address is required to use AthleteVault.");
  }

  const email = verifiedEmailAddress.emailAddress.trim().toLowerCase();
  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    email.split("@")[0] ||
    "AthleteVault User";
  const client = await getPool().connect();

  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [
      `clerk:${clerkUser.id}`
    ]);

    const linkedUserResult = await client.query<LocalUserRow>(
      `
      select local_user.id, local_user.name, local_user.email
      from external_identities identity
      join users local_user on local_user.id = identity.user_id
      where identity.provider = 'clerk'
        and identity.provider_subject = $1
      limit 1
      `,
      [clerkUser.id]
    );
    const linkedUser = linkedUserResult.rows[0];

    if (linkedUser) {
      await client.query(
        `
        update external_identities
        set
          email = $2,
          email_verified = true,
          last_seen_at = now()
        where provider = 'clerk'
          and provider_subject = $1
        `,
        [clerkUser.id, email]
      );
      await client.query("commit");
      return {
        ...linkedUser,
        email
      };
    }

    await client.query("select pg_advisory_xact_lock(hashtext($1))", [email]);

    const emailUserResult = await client.query<LocalUserRow>(
      `
      select id, name, email
      from users
      where lower(email) = $1
        and not is_minor
      limit 1
      `,
      [email]
    );
    let localUser = emailUserResult.rows[0];

    if (!localUser) {
      const newUserResult = await client.query<LocalUserRow>(
        `
        insert into users (id, name, email, is_minor)
        values ($1, $2, $3, false)
        returning id, name, email
        `,
        [`u_${randomUUID()}`, name, email]
      );
      localUser = newUserResult.rows[0];
    }

    if (!localUser) {
      throw new Error("AthleteVault could not create a local account.");
    }

    await client.query(
      `
      insert into external_identities (
        id,
        provider,
        provider_subject,
        user_id,
        email,
        email_verified,
        last_seen_at
      )
      values ($1, 'clerk', $2, $3, $4, true, now())
      `,
      [`identity_${randomUUID()}`, clerkUser.id, localUser.id, email]
    );
    await client.query("commit");
    return localUser;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
