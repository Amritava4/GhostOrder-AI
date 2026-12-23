"use strict";
const $ = (id) => document.getElementById(id);
async function request(path, data) {
    const res = await fetch(path, { method: data === undefined ? 'GET' : 'POST', headers: { 'X-Demo-Token': $('key').value, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!res.ok)
        throw Error(res.status + ' · ' + JSON.stringify((await res.json()).detail));
    return res.json();
}
function bind(button, task) {
    button.onclick = async () => {
        $('error').textContent = '';
        button.setAttribute('disabled', '');
        try {
            await task();
        }
        catch (e) {
            $('error').textContent = String(e);
        }
        finally {
            button.removeAttribute('disabled');
        }
    };
}
function line(parent, tag, content) {
    const node = document.createElement(tag);
    node.textContent = content;
    parent.append(node);
    return node;
}
async function refresh() {
    const data = await request('/queue');
    $('stats').replaceChildren();
    $('items').replaceChildren();
    $('monitor').replaceChildren();
    line($('monitor'), 'strong', data.monitoring.needs_attention + ' cases need attention');
    for (const [name, count] of Object.entries(data.monitoring.states))
        line($('monitor'), 'p', name + ' · ' + count);
    for (const [name, count] of Object.entries(data.monitoring.failures))
        line($('monitor'), 'p', name + ' failures · ' + count);
    for (const [name, count, ms, cost, unknown] of data.stats)
        line($('stats'), 'p', name + ' · ' + count + ' cases · median ' + ms + ' ms · ' + (cost === null ? 'unpriced' : '$' + cost.toFixed(6)) + ' · ' + unknown + ' unknown');
    for (const t of data.items.reverse()) {
        const card = line($('items'), 'article', '');
        line(card, 'strong', [t.state, t.source, t.method, t.reason].join(' · '));
        line(card, 'p', t.message);
        line(card, 'pre', JSON.stringify(t.proposal));
        const trace = line(card, 'details', '');
        line(trace, 'summary', 'Trace and outcome');
        line(trace, 'pre', JSON.stringify(t, null, 2));
        const row = line(card, 'section', '');
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Test condition');
        if (t.state === 'open' && t.proposal) {
            for (const f of ['none', 'rollback', 'timeout', 'pending', 'wrong_party', 'wrong_time'])
                select.add(new Option(f, f));
            row.append(select);
        }
        for (const action of t.state === 'processing' ? ['recover'] : t.state === 'review' ? ['resolve'] : t.state === 'open' ? (t.proposal ? ['approve', 'dismiss'] : ['dismiss']) : []) {
            bind(line(row, 'button', action), async () => { await request('/decision/' + t.id, { action, fault: select.value || 'none' }); await refresh(); });
        }
        if (t.regression_labeled)
            line(card, 'small', 'Regression label saved');
        else if (t.state === 'review' || t.state === 'closed') {
            const form = line(card, 'details', '');
            line(form, 'summary', 'Label as regression');
            const intent = document.createElement('select');
            intent.setAttribute('aria-label', 'Expected outcome');
            for (const [label, value] of [['Choose expected outcome', ''], ['Clarify / no booking', 'clarify'], ['Book', 'book']])
                intent.add(new Option(label, value));
            form.append(intent);
            const party = document.createElement('input');
            party.type = 'number';
            party.placeholder = 'Expected party size';
            party.min = '1';
            party.max = '12';
            form.append(party);
            const slot = document.createElement('input');
            slot.placeholder = 'Expected YYYY-MM-DD HH:MM';
            form.append(slot);
            const verdict = document.createElement('select');
            verdict.setAttribute('aria-label', 'Expected SQL verdict');
            for (const v of ['', 'verified', 'review', 'blocked'])
                verdict.add(new Option(v || 'Extraction only', v));
            form.append(verdict);
            const note = document.createElement('input');
            note.placeholder = 'Reason for label';
            note.maxLength = 300;
            form.append(note);
            bind(line(form, 'button', 'Save label'), async () => {
                if (!intent.value || !note.value.trim())
                    throw Error('Select an outcome and enter a reason');
                const expected = intent.value === 'book' ? { party: Number(party.value), slot: slot.value } : null;
                await request('/regressions', { source_id: t.id, expected, note: note.value, expected_verdict: verdict.value || null });
                await refresh();
            });
        }
    }
}
bind($('load'), refresh);
bind($('submit'), async () => { await request('/intake', { message: $('msg').value, ai: $('ai').checked }); await refresh(); });
bind($('import'), async () => { await request('/gmail/' + encodeURIComponent($('thread').value), {}); await refresh(); });
bind($('regress'), async () => {
    const result = await request('/regressions/run', {});
    $('eval').replaceChildren();
    line($('eval'), 'strong', result.total ? result.passed + '/' + result.total + ' labeled rule cases passed' : 'No labeled regressions yet');
    for (const c of result.cases)
        line($('eval'), 'pre', JSON.stringify(c, null, 2));
});
bind($('suite'), async () => {
    $('eval').replaceChildren();
    let passed = 0;
    for (const [fault, expected] of Object.entries({ none: 'verified', rollback: 'blocked', wrong_party: 'review', wrong_time: 'review', pending: 'review', timeout: 'verified' })) {
        const r = await request('/run', { party: 6, slot: '2028-09-18 20:00', fault, key: crypto.randomUUID() });
        if (expected === r.verdict)
            passed++;
        line($('eval'), 'div', fault + ' · expected ' + expected + ' · actual ' + r.verdict + ' · ' + r.elapsed_ms + ' ms');
    }
    line($('eval'), 'strong', passed + '/6 synthetic transaction checks passed');
});
