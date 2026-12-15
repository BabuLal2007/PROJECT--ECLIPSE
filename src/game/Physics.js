export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function resolveBodyWorld(body, dt, platforms, doors, movingPlatforms) {
  const prevBottom = body.y + body.h;
  body.onGround = false;
  body.standingPlatform = null;

  // Apply moving platform carry if riding one
  if (body.lastPlatform && !body.jumpingUp) {
    body.x += body.lastPlatform.dx || 0;
  }

  // Horizontal move + solid collision
  body.x += body.vx * dt;
  const solids = [];
  for (const p of platforms) {
    if (!p.oneWay && !p.collapsed) solids.push(p);
  }
  for (const d of doors) {
    if (!d.open) solids.push({ x: d.x, y: d.y, w: d.w, h: d.h });
  }
  for (const mp of movingPlatforms) {
    if (!mp.oneWay) solids.push(mp);
  }

  for (const s of solids) {
    if (rectsOverlap(body, s)) {
      // Ignore shallow floor-top overlap so horizontal pass never teleports an entity across a floor slab
      const footPenetration = (body.y + body.h) - s.y;
      const headPenetration = (s.y + s.h) - body.y;
      if (footPenetration > 0 && footPenetration <= 14 && body.vy >= 0) {
        body.y = s.y - body.h;
        continue;
      }
      if (headPenetration > 0 && headPenetration <= 10 && body.vy < 0) {
        continue;
      }
      if (body.vx > 0) {
        body.x = s.x - body.w;
        body.vx = 0;
      } else if (body.vx < 0) {
        body.x = s.x + s.w;
        body.vx = 0;
      }
    }
  }

  // Vertical move + gravity
  body.y += body.vy * dt;

  // Check solids vertically
  for (const s of solids) {
    if (rectsOverlap(body, s)) {
      if (body.vy >= 0) {
        body.y = s.y - body.h;
        body.vy = 0;
        body.onGround = true;
        if (s.dx !== undefined) body.standingPlatform = s;
      } else if (body.vy < 0) {
        body.y = s.y + s.h;
        body.vy = 0;
      }
    }
  }

  // Check one-way platforms (only when falling onto top surface)
  if (body.vy >= 0 && !body.dropThrough) {
    const oneWays = [...platforms.filter((p) => p.oneWay && !p.collapsed), ...movingPlatforms.filter((m) => m.oneWay)];
    for (const p of oneWays) {
      const horiz = body.x + body.w > p.x + 4 && body.x < p.x + p.w - 4;
      if (horiz && prevBottom <= p.y + 14 && body.y + body.h >= p.y) {
        body.y = p.y - body.h;
        body.vy = 0;
        body.onGround = true;
        body.standingPlatform = p;
      }
    }
  }

  body.lastPlatform = body.standingPlatform;
}
