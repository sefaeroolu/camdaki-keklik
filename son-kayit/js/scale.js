// Uyarlanır çözünürlük: yavaşlayınca düşer, toparlanınca geri yükselir. 1 saniyelik ortalamalarla karar verir
const STEP = .85, MIN = .5, SLOW = .027, FAST = .019;
export class Scaler {
  constructor() { this.reset(); }
  reset() { this.scale = 1; this.base = 0; this.from = 1; this.hold = 0; this.calm = 0; this.wait = 4; this.rose = 99; this.bad = 0; this.skip = 1; this.t = this.n = 0; }
  // kare süresini (sn) alır; ölçek değiştiyse true döner
  tick(raw) {
    if (!(raw > 0) || raw > .5) return false; this.t += raw; this.n++; if (this.t < 1) return false;      // sekme değişimi gibi duraklar sayılmaz
    const avg = this.t / this.n, sec = this.t; this.t = this.n = 0; this.hold -= sec; this.rose += sec; if (this.skip) { this.skip--; return false; }
    if (avg > SLOW) {
      this.calm = 0; if (this.hold > 0) return false; if (!this.base && !this.bad) { this.bad = 1; return false; } if (!this.base) { this.base = avg; this.from = this.scale; }
      if (this.scale > MIN) { if (this.rose < 6) this.wait = Math.min(60, this.wait * 2); return this.to(Math.max(MIN, this.scale * STEP)); }
      const gain = avg < this.base * .9; this.base = 0; if (gain || this.from <= this.scale) { this.hold = 30; return false; }
      this.hold = 1800; return this.to(this.from);      // düşürmek işe yaramadı (30 FPS sınırı ya da işlemci): netliği geri ver
    }
    this.base = this.bad = 0; if (avg > FAST || this.scale >= 1) { this.calm = 0; return false; }
    if ((this.calm += sec) < this.wait) return false; this.calm = 0; this.rose = 0; return this.to(Math.min(1, this.scale / STEP));
  }
  to(s) { this.scale = s; this.skip = 1; return true; }
}
