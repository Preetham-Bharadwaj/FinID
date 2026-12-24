// Creates two demo logins with made-up records: npm run seed:demo
// Running it again replaces them. It touches nothing else.
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { toIndiaDate } from '../src/lib/dates.js';
import { createAccountService } from '../src/services/accounts.js';
import { createAuthGateway } from '../src/services/authGateway.js';
import { RAVI, addDemoRecords } from '../src/services/demoData.js';

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 8) {
  console.error('Set DEMO_PASSWORD (8 characters or more) in .env first.');
  process.exit(1);
}

const WORKER_EMAIL = 'worker@finid-demo.example';
const LENDER_EMAIL = 'lender@finid-demo.example';

const config = loadConfig();
const db = createDb(config.databaseUrl, config.databaseCaFile);
const auth = createAuthGateway(config);
const accounts = createAccountService({ db, auth });
const today = toIndiaDate(new Date());

try {
  const { rows } = await db.query('select id from auth.users where email = any($1)', [
    [WORKER_EMAIL, LENDER_EMAIL],
  ]);
  for (const { id } of rows) await auth.deleteUser(id);

  const workerId = await accounts.registerWorker({
    email: WORKER_EMAIL,
    password,
    fullName: 'Ravi Kumar',
    city: 'Bengaluru',
    workType: RAVI.workType,
    workStartedOn: `${Number(today.slice(0, 4)) - 2}-01-10`,
  });
  await addDemoRecords({ db, workerId, plan: RAVI, today });
  await accounts.registerLender({
    email: LENDER_EMAIL,
    password,
    fullName: 'Anita Rao',
    organisationName: 'Demo Finance Co.',
  });

  const { finid } = await accounts.getAccount(workerId);
  console.log(`Demo accounts are ready. Password: the DEMO_PASSWORD you set.
  Worker: ${WORKER_EMAIL} (FinID ${finid})
  Lender: ${LENDER_EMAIL}`);
} finally {
  await db.close();
}
