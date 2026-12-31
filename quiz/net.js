// Связь телефонов с большим экраном через открытые MQTT-серверы.
// Каждое сообщение идёт сразу через все серверы, повторы отбрасываются по id:
// если один сервер упадёт, игра этого не заметит.
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('relay');
const RELAYS = local ? local.split(',') : [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://mqtt.eclipseprojects.io:443/mqtt',
];
const ROOT = 'cbr-mandariny-2027';
export const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

export class Net {
  // side: 'h' — большой экран, 'p' — телефон
  constructor(code, side, onMsg, onLink = () => {}) {
    this.out = `${ROOT}/${code}/${side}`;
    const inn = `${ROOT}/${code}/${side === 'h' ? 'p' : 'h'}`;
    const seen = new Set();
    const link = () => onLink(this.links = this.cs.filter(c => c.connected).length);
    this.links = 0;
    this.cs = [];
    for (const url of RELAYS) {
      const c = mqtt.connect(url, { clientId: 'mq' + rid(14), keepalive: 20, reconnectPeriod: 1500, connectTimeout: 7000, clean: true, queueQoSZero: false });
      this.cs.push(c);
      c.on('connect', () => c.subscribe(inn, { qos: 0 }, () => { link(); this.onup?.(); }));
      c.on('close', link);
      c.on('error', () => {});
      c.on('message', (_, buf) => {
        let m; try { m = JSON.parse(buf.toString()); } catch { return; }
        if (!m || typeof m !== 'object' || typeof m.id !== 'string' || seen.has(m.id)) return;
        seen.add(m.id);
        if (seen.size > 3000) for (const x of [...seen].slice(0, 1500)) seen.delete(x);
        onMsg(m);
      });
    }
  }
  send(m) {
    const s = JSON.stringify({ id: rid(), ...m });
    for (const c of this.cs) if (c.connected) c.publish(this.out, s, { qos: 0 });
  }
  wake() { for (const c of this.cs) if (!c.connected) c.reconnect(); }
  end() { for (const c of this.cs) c.end(true); }
}
