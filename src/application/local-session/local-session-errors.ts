export class LocalSessionError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class LocalSessionLockedError extends LocalSessionError {
  constructor() {
    super("La sesión local está bloqueada.");
  }
}

export class LocalSessionStateError extends LocalSessionError {}

export class PasswordConfirmationMismatchError extends LocalSessionError {
  constructor() {
    super("La confirmación de contraseña no coincide.");
  }
}

export class WeakLocalPasswordError extends LocalSessionError {
  constructor(minimumLength: number) {
    super(`La contraseña debe tener al menos ${minimumLength} caracteres.`);
  }
}

export class LocalSessionUnlockError extends LocalSessionError {
  constructor(options?: ErrorOptions) {
    super("No fue posible desbloquear la sesión local.", options);
  }
}

export class LocalSessionProtectionError extends LocalSessionError {
  constructor(options?: ErrorOptions) {
    super("No fue posible activar la protección local.", options);
  }
}
