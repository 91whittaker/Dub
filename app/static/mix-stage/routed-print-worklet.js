class RoutedPrintCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.channelCount = options.processorOptions?.channels === 1 ? 1 : 2;
    this.chunkSize = 4096;
    this.buffers = Array.from({length:this.channelCount}, () => new Float32Array(this.chunkSize));
    this.startFrame = null;
    this.stopFrame = null;
    this.active = false;
    this.size = 0;
    this.port.onmessage = ({data}) => {
      if (data?.type === 'start' && Number.isSafeInteger(data.frame) && !this.active && this.startFrame === null) {
        this.startFrame = data.frame;
      } else if (data?.type === 'flush') {
        if (this.active) this.flush();
      } else if (data === 'stop' || data?.type === 'stop') {
        if (Number.isSafeInteger(data?.frame) && (this.active || this.startFrame !== null)) this.stopFrame = data.frame;
        else this.finish();
      }
    };
  }
  flush() {
    if (!this.size) return;
    const channels = this.buffers.map(buffer => buffer.slice(0, this.size));
    this.port.postMessage({channels, frame:this.chunkFrame}, channels.map(channel => channel.buffer));
    this.size = 0;
  }
  finish() {
    this.flush();
    this.active = false;
    this.startFrame = this.stopFrame = null;
    this.port.postMessage({done:true});
  }
  process(inputs, outputs) {
    if (!this.active && this.startFrame === null) return true;
    const channels = inputs[0] ?? [];
    // A silent clock output goes only to a zero-gain sink; it never copies audio.
    const quantumSize = outputs[0]?.[0]?.length ?? channels[0]?.length ?? 128;
    for (let i = 0; i < quantumSize; i++) {
      const frame = currentFrame+i;
      if (this.stopFrame !== null && frame >= this.stopFrame) {
        this.finish();
        break;
      }
      if (!this.active) {
        if (frame < this.startFrame) continue;
        this.active = true;
        this.startFrame = null;
        this.port.postMessage({started:true,frame});
      }
      if (!this.size) this.chunkFrame = frame;
      for (let c=0; c<this.channelCount; c++) {
        this.buffers[c][this.size] = channels[c]?.[i] ?? 0;
      }
      if (++this.size === this.chunkSize) this.flush();
    }
    return true;
  }
}
registerProcessor('routed-print-capture', RoutedPrintCapture);
