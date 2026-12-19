export const GRAVITY = 1750;
export const MOVE_SPEED = 260;
export const JUMP_VELOCITY = -675;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 720;

export function createPlayer(x = 90, y = 420) {
  return { x, y, width: 38, height: 68, vx: 0, vy: 0, grounded: false, facing: 1 };
}

export function updatePlayer(player, input, platforms, dt) {
  const direction = Number(input.right) - Number(input.left);
  player.vx = direction * MOVE_SPEED;
  if (direction) player.facing = direction;
  if (input.jumpPressed && player.grounded) { player.vy = JUMP_VELOCITY; player.grounded = false; }
  player.vy += GRAVITY * dt;
  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.width, player.x + player.vx * dt));
  const oldBottom = player.y + player.height;
  player.y += player.vy * dt;
  player.grounded = false;
  if (player.vy >= 0) for (const p of platforms) {
    const overlaps = player.x + player.width > p.x && player.x < p.x + p.width;
    const crosses = oldBottom <= p.y && player.y + player.height >= p.y;
    if (overlaps && crosses) { player.y = p.y - player.height; player.vy = 0; player.grounded = true; }
  }
}
