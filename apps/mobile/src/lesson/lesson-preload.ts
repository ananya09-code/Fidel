export function wifiAvailable(network: {
  type?: string; isConnected?: boolean; isInternetReachable?: boolean;
}) {
  return network.type === "WIFI" && network.isConnected === true && network.isInternetReachable !== false;
}

// Serialize native operations so a fast swipe cannot leave an older clip cached.
export function createClipBuffer(load: (url: string) => Promise<void>, release: (url: string) => Promise<void>) {
  let pending = Promise.resolve();
  return (url: string) => {
    let current = true;
    let started = false;
    pending = pending.then(async () => {
      if (!current) return;
      started = true;
      await load(url);
    }).catch(() => {});
    return () => {
      current = false;
      pending = pending.then(async () => {
        if (started) await release(url);
      }).catch(() => {});
    };
  };
}
