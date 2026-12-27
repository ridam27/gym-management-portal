import { createClient } from '@supabase/supabase-js';
import { prisma } from 'gym-portal-db';

/**
 * Controlled CLI to provision the initial super_admin / additional admins, or reset an admin password.
 *
 * Provision / update:
 *   node --env-file=.env.local scripts/provision-admin.js --email admin@gym.com --name "Head Admin" --role super_admin --password "StrongPassword123!"
 *
 * Reset password:
 *   node --env-file=.env.local scripts/provision-admin.js --email admin@gym.com --password "NewStrongPassword123!" --reset-password
 */
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--reset-password') {
      args.resetPassword = true;
    } else if (argv[i].startsWith('--') && i + 1 < argv.length) {
      args[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function main() {
  const {
    email,
    name,
    role = 'super_admin',
    password,
    resetPassword = false,
  } = parseArgs(process.argv.slice(2));

  if (!email || !password || (!resetPassword && !name)) {
    console.error(
      'Usage:\n' +
        '  Provision: node --env-file=.env.local scripts/provision-admin.js --email <email> --name <name> --role <super_admin|admin> --password <password>\n' +
        '  Reset pwd: node --env-file=.env.local scripts/provision-admin.js --email <email> --password <new_password> --reset-password'
    );
    process.exit(1);
  }

  if (!resetPassword && !['super_admin', 'admin'].includes(role)) {
    console.error('Role must be either super_admin or admin.');
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const normalizedEmail = email.trim().toLowerCase();

  if (resetPassword) {
    const existingProfile = await prisma.adminProfile.findUnique({
      where: { email: normalizedEmail },
    });
    if (!existingProfile) {
      console.error(`No admin_profiles record found for ${normalizedEmail}.`);
      process.exit(1);
    }

    const { error: updateErr } = await supabase.auth.admin.updateUserById(
      existingProfile.authUserId,
      { password, email_confirm: true }
    );
    if (updateErr) {
      console.error('Password reset failed:', updateErr.message);
      process.exit(1);
    }

    console.log('Admin password reset successfully for:', existingProfile.email);
    return;
  }

  let authUserId = null;

  const { data, error } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (data?.user) {
    authUserId = data.user.id;
  } else {
    const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      console.error('Supabase Auth provisioning failed:', error?.message || listErr.message);
      process.exit(1);
    }
    const existingAuthUser = (listData?.users || []).find(
      (u) => u.email?.toLowerCase() === normalizedEmail
    );
    if (!existingAuthUser) {
      console.error('Supabase Auth provisioning failed:', error?.message);
      process.exit(1);
    }

    const { error: updateErr } = await supabase.auth.admin.updateUserById(existingAuthUser.id, {
      password,
      email_confirm: true,
      user_metadata: { name },
    });
    if (updateErr) {
      console.error('Failed to update existing Supabase Auth user:', updateErr.message);
      process.exit(1);
    }
    authUserId = existingAuthUser.id;
  }

  const profile = await prisma.adminProfile.upsert({
    where: { email: normalizedEmail },
    update: {
      authUserId,
      name: name.trim(),
      role,
      isActive: true,
    },
    create: {
      authUserId,
      email: normalizedEmail,
      name: name.trim(),
      role,
      isActive: true,
    },
  });

  console.log('Admin provisioned successfully:', {
    id: profile.id,
    email: profile.email,
    role: profile.role,
    isActive: profile.isActive,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
