import RNNodeJsMobile from 'nodejs-mobile-react-native';

export type NodeMessage = {type: string; payload: Record<string, unknown>};

export const sendToNode = (msg: NodeMessage) =>
  RNNodeJsMobile.sendMessage(JSON.stringify(msg));

export const onNodeMessage = (cb: (msg: NodeMessage) => void) => {
  const sub = RNNodeJsMobile.addListener('message', (raw: string) => {
    try {
      cb(JSON.parse(raw));
    } catch {}
  });
  return () => sub.remove();
};
