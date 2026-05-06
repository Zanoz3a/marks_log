let records = [];
let chartInstances = {};

const SUBJECTS = [
    { key: 'informatics', label: 'Информатика' },
    { key: 'physics', label: 'Физика' },
    { key: 'mathemathics', label: 'Математика' },
    { key: 'literature', label: 'Литература' },
    { key: 'music', label: 'Музыка' },
];

// ух люблю джс
// выбираем какой пейдж активный

document.querySelectorAll('.nav-item-button').forEach(item => {
    item.addEventListener('click', () => {
        const tab = item.dataset.tab;
        document.querySelectorAll('.nav-item-button').forEach(n => n.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        item.classList.add('active');
        document.getElementById('tab-' + tab).classList.add('active');

        if (tab === 'stats-table') renderStatsTable();
        if (tab === 'stats-chart') renderCharts();
    });
});

// загрузка

const fileInput = document.getElementById('fileInput');
const uploadZone = document.getElementById('uploadZone');

// драг н дроп

uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));

// делаем из csv массив строк

function parseCSVText(text) {
    const lines = text.trim().split(/\r?\n/); // тут и для линукса на всякий короче
    if (lines.length < 2) return [];
    const sep = lines[0].includes(';') ? ';' : ',';
    const headers = lines[0].split(sep).map(h => h.trim().toLowerCase());
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(sep);
        if (vals.length < 2) continue;
        const row = {};
        headers.forEach((h, idx) => {
            row[h] = (vals[idx] || '').trim();
        });
        rows.push(row);
    }
    return rows;
}

// готовим к отображению на сайте

function processUploadedData(rows, fileName) {
    const normalized = rows.map(row => ({
        name: row.name || row['фио'] || row['имя'] || '',
        class: row.class || row['класс'] || '',
        informatics: parseInt(row.informatics || row['информатика'] || 0) || '',
        physics: parseInt(row.physics || row['физика'] || 0) || '',
        mathemathics: parseInt(row.mathemathics || row['математика'] || 0) || '',
        literature: parseInt((row['literature '] || row.literature || row['литература']) || 0) || '',
        music: parseInt(row.music || row['музыка'] || 0) || '',
    })).filter(r => r.name);

    records = normalized;
    renderUploadTable(rows);
    renderEditorTable();
    document.getElementById('uploadTableWrapper').style.display = 'block';
}


// читаем xls таблицы

function readXLSX(file) {
    const reader = new FileReader();
    reader.onload = e => {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
        const rows = json.map(row => {
            const obj = {};
            Object.keys(row).forEach(k => { obj[k.trim().toLowerCase()] = String(row[k]).trim(); });
            return obj;
        });
        processUploadedData(rows, file.name);
    };
    reader.readAsArrayBuffer(file);
}

// просто чтение файла

function readFileEncoded(file, enc) {
    return new Promise(resolve => {
        const r = new FileReader();
        r.onload = e => resolve(e.target.result);
        r.readAsText(file, enc);
    });
}

// здесь именно парсим

async function readFileAutoEncode(file) {
    let text = await readFileEncoded(file, 'UTF-8');
    let parsed = parseCSVText(text);
    if (parsed.length === 0 || isGarbled(text)) {
        text = await readFileEncoded(file, 'windows-1251');
        parsed = parseCSVText(text);
    }
    return parsed;
}

// смотрим расширение и вызываем нужную функцию

async function handleFile(file) {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'xlsx') {
        readXLSX(file);
    } else {
        const parsed = await readFileAutoEncode(file);
        if (parsed.length > 0) processUploadedData(parsed, file.name);
        else alert('Не удалось прочесть файл.');
    }
}

fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    handleFile(file)
    fileInput.value = '';
});

uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    handleFile(file)
});

// проверяем, не сломан ли текст (если больше трех недоступных символов)

function isGarbled(text) {
    return (text.match(/\uFFFD/g) || []).length > 3;
}

document.querySelector('.upload-btn').addEventListener('click', e => {
    e.stopPropagation();
});

// строим таблицу

function renderUploadTable(rows) {
    if (!rows.length) return;
    const keys = Object.keys(rows[0]);
    const thead = document.getElementById('uploadThead');
    const tbody = document.getElementById('uploadTbody');
    thead.innerHTML = '<tr>' + keys.map(k => `<th>${k}</th>`).join('') + '</tr>';
    tbody.innerHTML = rows.map(row =>
            '<tr>' + keys.map(k => {
                const v = row[k];
                const num = parseInt(v);
                if (!isNaN(num) && num >= 2 && num <= 5 && k !== 'class' && k !== 'name') {
                    return `<td><span class="grade-pill grade-${num}">${num}</span></td>`;
                }
                return `<td>${v}</td>`;
            }).join('') + '</tr>'
    ).join('');
}

// редактор

function renderEditorTable() {
    const q = (document.getElementById('editorSearch').value || '').toLowerCase();
    const tbody = document.getElementById('editorTbody');
    const filtered = records.filter(r =>
        r.name.toLowerCase().includes(q) || r.class.toLowerCase().includes(q)
    );

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">Нет данных</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map((r) => {
        const realIdx = records.indexOf(r);
        return `<tr>
      <td>${r.name}</td>
      <td>${r.class}</td>
      ${SUBJECTS.map(s => `<td><span class="grade-pill grade-${r[s.key]}">${r[s.key]}</span></td>`).join('')}
      <td>
        <div class="action-btns">
          <button class="btn btn-edit" onclick="editRecord(${realIdx})">✎</button>
          <button class="btn btn-danger" onclick="deleteRecord(${realIdx})">✕</button>
        </div>
      </td>
    </tr>`;
    }).join('');
}

// новая запись

function saveRecord() {
    const grades = {
        informatics: parseInt(document.getElementById('fInformatics').value),
        physics: parseInt(document.getElementById('fPhysics').value),
        mathemathics: parseInt(document.getElementById('fMath').value),
        literature: parseInt(document.getElementById('fLiterature').value),
        music: parseInt(document.getElementById('fMusic').value),
    };

    const invalidGrade = Object.values(grades).some(g =>
        g !== '' && (!Number.isInteger(g) || isNaN(g) || (g < 2 || g > 5)));
    if (invalidGrade) { alert('Оценка должна быть целым числом от 2 до 5'); return; }

    const idx = parseInt(document.getElementById('editIndex').value);
    const name = document.getElementById('fName').value.trim();
    const cls  = document.getElementById('fClass').value.trim();
    if (!name || !cls) { alert('Заполните ФИО и класс'); return; }

    const record = {
        name,
        class: cls,
        informatics: parseInt(document.getElementById('fInformatics').value) || '',
        physics: parseInt(document.getElementById('fPhysics').value) || '',
        mathemathics: parseInt(document.getElementById('fMath').value) || '',
        literature: parseInt(document.getElementById('fLiterature').value) || '',
        music: parseInt(document.getElementById('fMusic').value) || '',
    };

    if (idx === -1) {
        records.push(record);
    } else {
        records[idx] = record;
    }

    cancelEdit();
    renderEditorTable();
}

function editRecord(idx) {
    const r = records[idx];
    document.getElementById('editIndex').value = idx;
    document.getElementById('fName').value = r.name;
    document.getElementById('fClass').value = r.class;
    document.getElementById('fInformatics').value = r.informatics;
    document.getElementById('fPhysics').value = r.physics;
    document.getElementById('fMath').value = r.mathemathics;
    document.getElementById('fLiterature').value = r.literature;
    document.getElementById('fMusic').value = r.music;
    document.getElementById('formTitle').textContent = 'Редактировать запись';
    document.getElementById('fName').focus();
}

// действия с учеником

function deleteRecord(idx) {
    if (!confirm('Удалить запись «' + records[idx].name + '»?')) return;
    records.splice(idx, 1);
    renderEditorTable();
}

function cancelEdit() {
    document.getElementById('editIndex').value = -1;
    document.getElementById('formTitle').textContent = 'Добавить ученика';
    ['fName','fClass','fInformatics','fPhysics','fMath','fLiterature','fMusic']
        .forEach(id => document.getElementById(id).value = '');
}

// среднее, медиана и тп, все для статистики

function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function median(arr) {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m-1] + s[m]) / 2;
}

function gradeDistrib(arr) {
    const dist = { 2: 0, 3: 0, 4: 0, 5: 0 };
    arr.forEach(v => { if (dist[v] !== undefined) dist[v]++; });
    return dist;
}

function getClasses() {
    return [...new Set(records.map(r => r.class))].sort();
}

// стата в таблицах

function renderStatsTable() {
    const container = document.getElementById('statsTableContent');
    if (!records.length) {
        container.innerHTML = '<p class="empty-state">Загрузите данные, чтобы увидеть статистику</p>';
        return;
    }

    const classes = getClasses();
    let html = '';

    // стата по каждому классу

    classes.forEach(cls => {
        const clsRecs = records.filter(r => r.class === cls);
        html += `<div class="stats-section">
      <div class="stats-section-title">Класс ${cls} — ${clsRecs.length} учеников</div>
      <div class="stats-table-wrapper">${buildSubjectTable(clsRecs)}</div>
    </div>`;
    });

    // по всем классам вместе

    html += `<div class="stats-section">
    <div class="stats-section-title">Все классы — ${records.length} учеников</div>
    <div class="stats-table-wrapper">${buildSubjectTable(records)}</div>
  </div>`;

    container.innerHTML = html;
}

function buildSubjectTable(recs) {
    const gradeNums = [5, 4, 3, 2];
    let html = `<table class="stats-table">
    <thead>
      <tr>
        <th class="left">Предмет</th>
        <th>Среднее</th>
        <th>Медиана</th>
        ${gradeNums.map(g => `<th><span class="grade-pill grade-${g}">${g}</span></th>`).join('')}
        ${gradeNums.map(g => `<th>% на ${g}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

    SUBJECTS.forEach(({ key, label }) => {
        const grades = recs.map(r => parseInt(r[key])).filter(v => v >= 2 && v <= 5);
        const avg = mean(grades).toFixed(2);
        const med = median(grades).toFixed(1);
        const dist = gradeDistrib(grades);
        const total = grades.length;

        html += `<tr>
      <td class="subject-name">${label}</td>
      <td class="stats-num">${avg}</td>
      <td class="stats-num">${med}</td>
      ${gradeNums.map(g => `<td class="stats-num">${dist[g]}</td>`).join('')}
      ${gradeNums.map(g => `<td class="stats-num">${total ? (dist[g]/total*100).toFixed(1) : 0}%</td>`).join('')}
    </tr>`;
    });

    html += '</tbody></table>';
    return html;
}

// отображаем все на графиках

function destroyChart(id) {
    if (chartInstances[id]) {
        chartInstances[id].destroy(); // это фича Chartjs, destroy - оттуда,
        // он просто очищает график и канвас
        delete chartInstances[id]; // а это убирает ссылку и упоминания о графике
    }
}

const chart_colors = {
    5: 'rgba(71,232,160,0.8)',
    4: 'rgba(71,144,232,0.8)',
    3: 'rgba(232,197,71,0.8)',
    2: 'rgba(232,85,71,0.8)',
};

function renderCharts() {
    const empty = document.getElementById('chartsEmpty');
    const grid  = document.getElementById('chartsGrid');

    if (!records.length) {
        empty.style.display = 'block';
        grid.style.display = 'none';
        return;
    }

    empty.style.display = 'none';
    grid.style.display = 'grid';

    const subjectKey = document.getElementById('chartSubjectSelect').value;
    const classes = getClasses();

    // средние по классам

    destroyChart('chartAvg');
    const avgData = classes.map(cls => {
        const vals = records.filter(r => r.class === cls).map(r => parseFloat(r[subjectKey])).filter(Boolean);
        return mean(vals).toFixed(2);
    });
    chartInstances['chartAvg'] = new Chart(document.getElementById('chartAvg'), {
        type: 'bar',
        data: {
            labels: classes,
            datasets: [{
                label: 'Средняя оценка',
                data: avgData,
                backgroundColor: classes.map((_, i) => `hsl(${200 + i * 40}, 80%, 65%)`),
                borderRadius: 6,
                borderSkipped: false,
            }]
        },
        options: chartOptions({ yMin: 1, yMax: 5 })
    });

    // графики по оценкам

    destroyChart('chartDist');
    const allGrades = records.map(r => parseInt(r[subjectKey])).filter(v => v >= 2 && v <= 5);
    const dist = gradeDistrib(allGrades);
    chartInstances['chartDist'] = new Chart(document.getElementById('chartDist'), {
        type: 'doughnut',
        data: {
            labels: ['Отлично (5)', 'Хорошо (4)', 'Удовл. (3)', 'Неудовл. (2)'],
            datasets: [{
                data: [dist[5], dist[4], dist[3], dist[2]],
                backgroundColor: [chart_colors[5], chart_colors[4], chart_colors[3], chart_colors[2]],
                borderWidth: 0,
                hoverOffset: 8,
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { labels: { color: '#7a7a9a', font: { family: 'Golos Text', size: 12 } } }
            }
        }
    });

    // граифки по предмету

    destroyChart('chartSubjects');
    const subjectAvgs = SUBJECTS.map(s => {
        const vals = records.map(r => parseFloat(r[s.key])).filter(Boolean);
        return mean(vals).toFixed(2);
    });
    chartInstances['chartSubjects'] = new Chart(document.getElementById('chartSubjects'), {
        type: 'bar',
        data: {
            labels: SUBJECTS.map(s => s.label),
            datasets: [{
                label: 'Средняя оценка',
                data: subjectAvgs,
                backgroundColor: 'rgba(232,197,71,0.75)',
                borderRadius: 6,
                borderSkipped: false,
            }]
        },
        options: chartOptions({ yMin: 1, yMax: 5 })
    });

    // медиана по всем классам

    destroyChart('chartMedian');
    const medData = classes.map(cls => {
        const vals = records.filter(r => r.class === cls).map(r => parseFloat(r[subjectKey])).filter(Boolean);
        return median(vals).toFixed(2);
    });
    chartInstances['chartMedian'] = new Chart(document.getElementById('chartMedian'), {
        type: 'line',
        data: {
            labels: classes,
            datasets: [{
                label: 'Медиана',
                data: medData,
                borderColor: 'rgba(71,232,160,0.9)',
                backgroundColor: 'rgba(71,232,160,0.1)',
                pointBackgroundColor: 'rgba(71,232,160,1)',
                pointRadius: 5,
                tension: 0.3,
                fill: true,
            }]
        },
        options: chartOptions({ yMin: 1, yMax: 5 })
    });
}

// пресеты Chartjs

function chartOptions({ yMin = 0, yMax = 5, title = '' } = {}) {
    return {
        responsive: true,
        plugins: {
            legend: { labels: { color: '#7a7a9a', font: { family: 'Golos Text', size: 12 } } },
            title: title ? { display: false } : undefined,
        },
        scales: {
            x: {
                ticks: { color: '#7a7a9a', font: { family: 'Golos Text', size: 12 } },
                grid:  { color: 'rgba(42,42,58,0.7)' },
            },
            y: {
                min: yMin, max: yMax,
                ticks: { color: '#7a7a9a', font: { family: 'Golos Text', size: 12 }, stepSize: 1 },
                grid:  { color: 'rgba(42,42,58,0.7)' },
            }
        }
    };
}

// точка входа
renderEditorTable();