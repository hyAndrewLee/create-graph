export function installCursor() {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  layer.innerHTML = `
    <style>
      body, body * { cursor: none !important; }
      #recording-cursor {
        position: absolute;
        top: 0;
        left: 0;
        overflow: visible;
        filter: drop-shadow(0 1px 2px #182d2b99);
      }
    </style>
    <svg id="recording-cursor" width="32" height="38" viewBox="0 0 32 38">
      <path d="M0 0 27 21 15 22 20 33 13 36 8 24 0 32Z"
        fill="#192d2b" stroke="white" stroke-width="2.5" stroke-linejoin="round" />
    </svg>`;
  document.body.append(layer);
  const cursor = layer.querySelector('svg');
  cursor.style.visibility = 'hidden';
  const move = ({clientX, clientY}) => {
    cursor.style.visibility = 'visible';
    cursor.style.transform = `translate(${clientX}px, ${clientY}px)`;
  };
  document.addEventListener('pointermove', move, {capture: true});
  document.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    move(event);
    const ring = document.createElement('div');
    ring.style.cssText = `position:absolute;left:${event.clientX - 23}px;top:${event.clientY - 23}px;
      width:46px;height:46px;border:4px solid #ad3d20;border-radius:50%;box-shadow:0 0 0 2px white`;
    layer.insertBefore(ring, cursor);
    ring.animate([
      {transform: 'scale(.4)', opacity: 1},
      {transform: 'scale(1.7)', opacity: 0},
    ], {duration: 650, easing: 'ease-out'}).finished.then(() => ring.remove());
  }, {capture: true});
}
