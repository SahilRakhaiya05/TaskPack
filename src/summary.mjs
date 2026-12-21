export function summarizeOffline(rows) {
  const checks = rows.length;
  let failures = 0;
  const restartRounds = new Set();
  const failedNames = [];
  const seenFailed = new Set();
  for (const row of rows) {
    if (!row.pass) {
      failures++;
      if (!seenFailed.has(row.name)) {
        seenFailed.add(row.name);
        failedNames.push(row.name);
      }
    }
    if (row.restart) {
      restartRounds.add(row.round);
    }
  }
  return {
    checks,
    failures,
    restarts: restartRounds.size,
    failedTasks: failedNames
  };
}
