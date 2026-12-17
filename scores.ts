// Replaced by esbuild in server.ts.
declare const process: { env: { HIGH_SCORES_TOKEN: string; URL: string } };

export function saved(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows can disable storage. The current run still works.
  }
}

type Entry = { name: string; score: number; level?: number };

function table(scores: Entry[]) {
  const table = document.createElement('table');
  table.createCaption().textContent = 'High scores';
  const header = table.createTHead().insertRow();
  for (const text of ['Rank', 'Name', 'Score', 'Level']) {
    const th = document.createElement('th');
    th.textContent = text;
    header.append(th);
  }
  const body = table.createTBody();
  scores.slice(0, 3).forEach((entry, i) => {
    const row = body.insertRow();
    for (const text of [`#${i + 1}`, entry.name, entry.score, entry.level ?? 1]) {
      row.insertCell().textContent = String(text);
    }
  });
  return table;
}

export async function showResults(score: number, level: number, record: boolean) {
  document.getElementById('finalScore')!.textContent = String(score);
  document.getElementById('finalLevel')!.textContent = String(level);
  const share = document.getElementById('shareLink') as HTMLAnchorElement;
  share.hidden = !(record && process.env.URL);
  if (!share.hidden) {
    share.href = process.env.URL;
    share.textContent = `See if you can beat my high score of ${score}!`;
  }
  // A response from an earlier run can only update its own detached board.
  const board = document.createElement('div');
  document.getElementById('highScoresBoard')!.replaceChildren(board);
  try {
    const response = await fetch('/api/high-scores');
    if (!response.ok) return;
    const scores: Entry[] = await response.json();
    if (scores.length) board.append(table(scores));
    const token = process.env.HIGH_SCORES_TOKEN;
    if (!token || (scores.length >= 3 && score <= scores[2].score)) return;

    const submit = async (name: string) => {
      try {
        const result = await fetch('/api/high-scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-API-Key': token },
          body: JSON.stringify({ name, score, level }),
        });
        if (!result.ok) throw new Error('Score not saved');
        board.replaceChildren(table(await result.json()));
        save('hsName', name);
      } catch {
        const message = document.createElement('p');
        message.textContent = 'Could not save to the leaderboard.';
        board.prepend(message);
      }
    };

    const name = saved('hsName');
    if (name) return submit(name);
    const form = document.createElement('form');
    const label = document.createElement('label');
    label.textContent = 'Top three! Enter your name';
    const input = document.createElement('input');
    input.required = true;
    input.setAttribute('autocomplete', 'nickname');
    label.append(document.createElement('br'), input);
    const button = document.createElement('button');
    button.textContent = 'Submit';
    form.append(label, button);
    board.prepend(form);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name || button.disabled) return;
      button.disabled = true;
      await submit(name);
      button.disabled = false;
    });
  } catch {
    // A leaderboard outage should not prevent a restart or erase local scores.
  }
}
