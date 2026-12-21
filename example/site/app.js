const panel = document.querySelector('#detail');
document.querySelector('#state').textContent = navigator.onLine ? 'Connected' : 'Offline';
for (const button of document.querySelectorAll('nav button')) {
  button.onclick = async () => {
    document.querySelector('.active')?.classList.remove('active');
    button.classList.add('active');
    try {
      const response = await fetch('/data/' + button.id + '.json');
      if (!response.ok) throw Error();
      const data = await response.json();
      panel.innerHTML = '<h2></h2><section></section>';
      panel.querySelector('h2').textContent = data.title;
      const content = panel.querySelector('section');
      if (button.id === 'brief') content.textContent = data.description;
      if (button.id === 'checklist') {
        content.innerHTML = '<button id="start">Start inspection</button>';
        content.querySelector('#start').onclick = () => {
          content.textContent = data.items.length + ' items ready';
          const ul = document.createElement('ul');
          for (const item of data.items) {
            const li = document.createElement('li');
            li.textContent = item;
            ul.append(li);
          }
          content.append(ul);
        };
      }
      if (button.id === 'parts') {
        content.innerHTML = '<input id="query" aria-label="Part number" placeholder="Part number"><button id="find">Find</button><div id="result"></div>';
        content.querySelector('#find').onclick = () => {
          const key = content.querySelector('#query').value.toUpperCase();
          content.querySelector('#result').textContent = data.bins[key] || 'Unknown part';
        };
      }
    } catch {
      panel.innerHTML = '<h2 class="problem">Task unavailable offline</h2>Reconnect to load this record.';
    }
  };
}
document.body.dataset.ready='yes';
