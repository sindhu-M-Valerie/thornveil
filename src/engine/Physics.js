export const GRAVITY = 1750;
export const MOVE_SPEED = 260;
export const JUMP_VELOCITY = -675;
export const DOUBLE_JUMP_VELOCITY = -670;
export const WORLD_HEIGHT = 720;

export function createPlayer(x = 90, y = 500) {
  return {
    x, y, width: 34, height: 92, vx: 0, vy: 0,
    grounded: false, facing: 1,
    jumpsUsed: 0, coyote: 0, jumpBuffer: 0,
    lastJump: null, // 'ground' | 'air' | null, read (and cleared) by the engine
  };
}

// world = { width, doubleJump }
export function updatePlayer(player, input, platforms, dt, world) {
  const direction = Number(input.right) - Number(input.left);
  player.vx = direction * MOVE_SPEED;
  if (direction) player.facing = direction;

  if (input.jumpPressed) player.jumpBuffer = 0.16;
  player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

  if (player.grounded) {
    player.coyote = 0.1;
    player.jumpsUsed = 0;
  } else {
    player.coyote = Math.max(0, player.coyote - dt);
    // walked off a ledge: the ground jump is spent once coyote time runs out
    if (player.coyote === 0 && player.jumpsUsed === 0) player.jumpsUsed = 1;
  }

  const maxJumps = world.doubleJump ? 2 : 1;
  if (player.jumpBuffer > 0) {
    if (player.grounded || player.coyote > 0) {
      player.vy = JUMP_VELOCITY;
      player.grounded = false;
      player.coyote = 0;
      player.jumpsUsed = 1;
      player.jumpBuffer = 0;
      player.lastJump = 'ground';
    } else if (player.jumpsUsed < maxJumps) {
      player.vy = DOUBLE_JUMP_VELOCITY;
      player.jumpsUsed = maxJumps;
      player.jumpBuffer = 0;
      player.lastJump = 'air';
    }
  }

  player.vy += GRAVITY * dt;
  player.x = Math.max(0, Math.min(world.width - player.width, player.x + player.vx * dt));
  const oldBottom = player.y + player.height;
  player.y += player.vy * dt;
  player.grounded = false;
  if (player.vy >= 0) {
    for (const p of platforms) {
      const overlaps = player.x + player.width > p.x && player.x < p.x + p.width;
      const crosses = oldBottom <= p.y && player.y + player.height >= p.y;
      if (overlaps && crosses) {
        player.y = p.y - player.height;
        player.vy = 0;
        player.grounded = true;
      }
    }
  }
}
