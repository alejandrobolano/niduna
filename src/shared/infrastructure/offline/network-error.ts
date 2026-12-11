export class OfflineNetworkError extends Error {
  constructor() {
    super('network_unavailable');
  }
}
