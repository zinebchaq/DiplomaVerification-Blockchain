export function getUserFacingError(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error && error.code === 4001) {
    return "La demande a été refusée dans MetaMask.";
  }

  if (typeof error === "object" && error !== null) {
    if ("shortMessage" in error && typeof error.shortMessage === "string") {
      return error.shortMessage;
    }
    if ("reason" in error && typeof error.reason === "string") {
      return error.reason;
    }
    if ("message" in error && typeof error.message === "string") {
      return error.message;
    }
  }

  return "Une erreur inattendue est survenue. Réessayez ou consultez la console du navigateur.";
}
