export type Vec3 = {
  x: number;
  y: number;
  z: number;
};

type Particle = {
  position: Vec3;
  previous: Vec3;
  original: Vec3;
  force: Vec3;
};

type Constraint = {
  a: number;
  b: number;
  restLength: number;
  stiffness: number;
};

type ClothOptions = {
  damping?: number;
  recovery?: number;
  constraintIterations?: number;
};

export class ClothSimulation {
  particles: Particle[] = [];
  private constraints: Constraint[] = [];
  private readonly width: number;
  private readonly height: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly damping: number;
  private readonly recovery: number;
  private readonly constraintIterations: number;

  constructor(width: number, height: number, cols: number, rows: number, options: ClothOptions = {}) {
    this.width = width;
    this.height = height;
    this.cols = cols;
    this.rows = rows;
    this.damping = options.damping ?? 0.965;
    this.recovery = options.recovery ?? 0.012;
    this.constraintIterations = options.constraintIterations ?? 3;

    this.createParticles();
    this.createConstraints();
  }

  step(dt: number, time: number) {
    const stableDt = Math.min(dt, 1 / 30);
    this.integrate(stableDt, time);

    for (let i = 0; i < this.constraintIterations; i++) {
      this.solveConstraints();
    }

    this.clearForces();
  }

  applyForceToNearestPoint(point: Vec3, force: Vec3, radius = 0.5) {
    const radiusSq = radius * radius;

    for (const particle of this.particles) {
      const dx = particle.position.x - point.x;
      const dy = particle.position.y - point.y;
      const dz = particle.position.z - point.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < radiusSq) {
        const distance = Math.sqrt(distSq);
        const strength = 1 - distance / radius;
        const shaped = strength * strength * (3 - 2 * strength);

        particle.force.x += force.x * shaped;
        particle.force.y += force.y * shaped;
        particle.force.z += force.z * shaped;
      }
    }
  }

  reset() {
    for (const particle of this.particles) {
      particle.position = { ...particle.original };
      particle.previous = { ...particle.original };
      particle.force = { x: 0, y: 0, z: 0 };
    }
  }

  private createParticles() {
    for (let y = 0; y <= this.rows; y++) {
      for (let x = 0; x <= this.cols; x++) {
        const edge = this.edgeOffset(x, y);
        const position = {
          x: (x / this.cols - 0.5) * this.width + edge.x,
          y: (0.5 - y / this.rows) * this.height + edge.y,
          z: edge.z,
        };

        this.particles.push({
          position: { ...position },
          previous: { ...position },
          original: { ...position },
          force: { x: 0, y: 0, z: 0 },
        });
      }
    }
  }

  private createConstraints() {
    for (let y = 0; y <= this.rows; y++) {
      for (let x = 0; x <= this.cols; x++) {
        if (x < this.cols) {
          this.addConstraint(this.index(x, y), this.index(x + 1, y), 1);
        }
        if (y < this.rows) {
          this.addConstraint(this.index(x, y), this.index(x, y + 1), 1);
        }
        if (x < this.cols && y < this.rows) {
          this.addConstraint(this.index(x, y), this.index(x + 1, y + 1), 0.42);
          this.addConstraint(this.index(x + 1, y), this.index(x, y + 1), 0.42);
        }
        if (x < this.cols - 1) {
          this.addConstraint(this.index(x, y), this.index(x + 2, y), 0.18);
        }
        if (y < this.rows - 1) {
          this.addConstraint(this.index(x, y), this.index(x, y + 2), 0.18);
        }
      }
    }
  }

  private integrate(dt: number, time: number) {
    const dtSq = dt * dt * 60;

    for (const particle of this.particles) {
      const idleWave =
        Math.sin(particle.original.x * 3.1 + time * 1.35) * 0.0019 +
        Math.sin(particle.original.y * 2.4 + time * 1.05) * 0.0015;

      particle.force.z += idleWave;
      particle.force.x += (particle.original.x - particle.position.x) * this.recovery;
      particle.force.y += (particle.original.y - particle.position.y) * this.recovery;
      particle.force.z += (particle.original.z - particle.position.z) * this.recovery;

      const velocity = {
        x: (particle.position.x - particle.previous.x) * this.damping,
        y: (particle.position.y - particle.previous.y) * this.damping,
        z: (particle.position.z - particle.previous.z) * this.damping,
      };

      const next = {
        x: particle.position.x + velocity.x + particle.force.x * dtSq,
        y: particle.position.y + velocity.y + particle.force.y * dtSq,
        z: particle.position.z + velocity.z + particle.force.z * dtSq,
      };

      particle.previous = { ...particle.position };
      particle.position = next;
    }
  }

  private solveConstraints() {
    for (const constraint of this.constraints) {
      const p1 = this.particles[constraint.a];
      const p2 = this.particles[constraint.b];
      const dx = p2.position.x - p1.position.x;
      const dy = p2.position.y - p1.position.y;
      const dz = p2.position.z - p1.position.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
      const diff = (distance - constraint.restLength) / distance;
      const correction = 0.5 * constraint.stiffness * diff;
      const cx = dx * correction;
      const cy = dy * correction;
      const cz = dz * correction;

      p1.position.x += cx;
      p1.position.y += cy;
      p1.position.z += cz;

      p2.position.x -= cx;
      p2.position.y -= cy;
      p2.position.z -= cz;
    }
  }

  private clearForces() {
    for (const particle of this.particles) {
      particle.force.x = 0;
      particle.force.y = 0;
      particle.force.z = 0;
    }
  }

  private addConstraint(a: number, b: number, stiffness: number) {
    this.constraints.push({
      a,
      b,
      restLength: distance(this.particles[a].position, this.particles[b].position),
      stiffness,
    });
  }

  private edgeOffset(x: number, y: number): Vec3 {
    const bottomStrength = y === this.rows ? 1 : 0;
    const sideStrength = x === 0 || x === this.cols ? 0.28 : 0;
    const topStrength = y === 0 ? 0.14 : 0;
    const seed = x * 97.31 + y * 41.73;
    const jag = noise(seed) - 0.5;
    const rough = noise(seed + 19.1) - 0.5;

    return {
      x: jag * sideStrength * 0.12,
      y: bottomStrength * (rough * 0.16 + Math.abs(jag) * 0.08) + topStrength * rough * 0.05,
      z: (bottomStrength + sideStrength) * jag * 0.012,
    };
  }

  private index(x: number, y: number) {
    return y * (this.cols + 1) + x;
  }
}

function distance(a: Vec3, b: Vec3) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function noise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}
