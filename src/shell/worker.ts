// Blank pages are made off the main thread: finding a proof can take a second or two on an old phone.
import { make } from '../core/generator.ts';

self.onmessage = (e: MessageEvent<string>) => self.postMessage(make(e.data));
