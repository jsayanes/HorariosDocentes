export class LocalCryptoError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class InvalidCryptoInputError extends LocalCryptoError {}

export class UnsupportedCryptoFormatError extends LocalCryptoError {}

export class InvalidPasswordError extends LocalCryptoError {
  constructor() {
    super("No fue posible desbloquear la protección local.");
  }
}

export class TamperedEncryptedDataError extends LocalCryptoError {
  constructor() {
    super("No fue posible verificar los datos protegidos.");
  }
}
