// Several game servers behind one address: `npm run harbour -- 3`.
// Stop one of them to see what happens to its rooms, and to all the others.
import { createHarbour } from "../server/harbour.ts";

const count = Number(process.argv[2] ?? 3);
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(count) || count < 1 || count > 16) {
  console.error("Usage: npm run harbour -- [1 to 16]");
  process.exit(1);
}

const harbour = createHarbour(count, (news) => {
  console.log(`${new Date().toLocaleTimeString("en-GB")}  ${news}`);
});
await harbour.ready();
harbour.server.listen(port, () => {
  console.log(`The harbour is open on http://localhost:${port}`);
  for (const { name, process } of harbour.docks) console.log(`  ${name}: stop it with  kill ${process.pid}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    harbour.close();
    process.exit(0);
  });
}
