// Authored columns for Moonfern Market. Connections are still projected from the model.
const showcaseColumns = {
  market: [['checkout'], ['payments', 'fulfilment']],
  checkout: [['gateway'], ['orders']],
  gateway: [['request', 'session-cache', 'gateway-log']],
  request: [['submit'], ['verify-session']],
  orders: [['order-write', 'publish-pay'], ['orders-db']],
  'order-write': [['accept-order'], ['save-order']],
  payments: [['pay-intake'], ['card-service']],
  'pay-intake': [['pay-queue', 'claim-pay', 'lease-db']],
  'card-service': [['authorize', 'ledger'], ['declined', 'release-order']],
  authorize: [['request-auth', 'retry-timer'], ['primary-pay', 'backup-pay'], ['accept-auth']],
  fulfilment: [['warehouse'], ['delivery']],
  warehouse: [['ship-queue', 'pick', 'pack'], [null, 'inventory-db', 'parcel-db']],
  delivery: [['book', 'backup-carrier'], ['primary-carrier', 'dispatch', 'notify-queue', 'notify']],
};

// Separate ports and tracks for the two return branches and their forward neighbors.
const showcaseTracks = {
  'retry-timeout': [16, 0, 40],
  'approve-backup': [0, 16, 40],
  'carrier-fallback': [16, -29, 54],
  'release-paid': [0, 0, 70],
};

function createShowcaseLayout({pad, band, gap, lane, bend}) {
  const rowGap = gap + 8;
  const wide = new Set(['authorize', 'card-service', 'delivery']);
  const labeled = new Set(['checkout', 'payments']);

  function arrange(id, parts) {
    const byId = new Map(parts.map(part => [part.id, part]));
    const gutter = wide.has(id) ? lane + gap : labeled.has(id) ? lane : gap + pad;
    let x = pad;
    for (const column of showcaseColumns[id]) {
      const right = x + Math.max(...column.filter(Boolean).map(child => byId.get(child).w));
      let y = band;
      for (const child of column) {
        if (!child) {
          y += 64 + rowGap;
          continue;
        }
        const part = byId.get(child);
        Object.assign(part, {x, y, columnRight: right});
        y += part.h + rowGap;
      }
      x = right + gutter;
    }
    return {w: x - gutter + pad, h: Math.max(...parts.map(part => part.y + part.h)) + pad};
  }

  function route(e, from, to) {
    if (from.x === to.x) {
      const down = to.y > from.y;
      const x = from.x + Math.min(from.w, to.w) / 2;
      const startY = down ? from.y + from.h : from.y;
      const endY = down ? to.y : to.y + to.h;
      return {d: `M${x} ${startY} V${endY}`, x, startY, lx: x + 12, ly: (startY + endY) / 2 + 4, anchor: 'start'};
    }

    const forward = from.x < to.x;
    const [left, right] = forward ? [from, to] : [to, from];
    const [fromOffset = 0, toOffset = 0, track = 0] = showcaseTracks[e.id] ?? [];
    const port = (box, offset) => Math.min(box.y + box.h - 10 + Math.min(0, offset), Math.max(from.y, to.y) + 32 + offset);
    const x = forward ? from.x + from.w : from.x;
    const end = forward ? to.x : to.x + to.w;
    const startY = port(from, fromOffset);
    const endY = port(to, toOffset);
    const turn = (left.columnRight + right.x) / 2 + track;
    const lx = (left.columnRight + right.x) / 2;
    if (startY === endY) return {d: `M${x} ${startY} H${end}`, x, startY, lx, ly: startY - 10};

    const dx = forward ? 1 : -1;
    const dy = Math.sign(endY - startY);
    const r = Math.min(bend, Math.abs(endY - startY) / 2);
    const d = `M${x} ${startY} H${turn - dx * r} Q${turn} ${startY} ${turn} ${startY + dy * r}`
      + ` V${endY - dy * r} Q${turn} ${endY} ${turn + dx * r} ${endY} H${end}`;
    const ly = e.id === 'carrier-fallback' ? startY + 22 : (forward ? startY : endY) - 10;
    return {d, x, startY, lx, ly};
  }

  return {arrange, route};
}
