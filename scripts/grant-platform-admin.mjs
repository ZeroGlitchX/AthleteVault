import { createClient } from "./db.mjs";

const email = process.argv[2] || process.env.BREAK_GLASS_USER_EMAIL;

if (!email) {
  throw new Error(
    "Provide an adult user email: npm run auth:grant-platform-admin -- owner@example.com"
  );
}

const client = createClient();

try {
  await client.connect();
  const result = await client.query(
    `
    insert into platform_roles (user_id, role, granted_by_user_id)
    select id, 'platform_super_admin', id
    from users
    where lower(email) = lower($1)
      and not is_minor
    on conflict (user_id, role) do nothing
    returning user_id
    `,
    [email]
  );

  if (result.rowCount) {
    console.log(`Granted platform_super_admin to ${email}.`);
  } else {
    const existing = await client.query(
      `
      select local_user.id
      from users local_user
      join platform_roles platform_role on platform_role.user_id = local_user.id
      where lower(local_user.email) = lower($1)
        and platform_role.role = 'platform_super_admin'
      `,
      [email]
    );

    if (existing.rows[0]) {
      console.log(`${email} is already a platform super-admin.`);
    } else {
      throw new Error(`No adult AthleteVault user exists for ${email}.`);
    }
  }
} finally {
  await client.end();
}
