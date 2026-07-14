// Rendering: owns the render pipeline, uniform buffer and per-frame draw.
//
// A single full-screen-triangle pipeline draws the entire procedural scene; all
// variation comes from the uniform buffer, so changing planet parameters never
// requires rebuilding the pipeline.

import { createShaderModule, type GPUContext } from './gpu';
import { packUniforms, UNIFORM_BYTES, UNIFORM_FLOATS, type FrameState } from './uniforms';
import shaderSource from './shaders/scene.wgsl?raw';

export class Renderer {
  private gpu: GPUContext;
  private pipeline!: GPURenderPipeline;
  private uniformBuffer!: GPUBuffer;
  private bindGroup!: GPUBindGroup;
  private uniformData = new Float32Array(UNIFORM_FLOATS);

  constructor(gpu: GPUContext) {
    this.gpu = gpu;
  }

  async init(): Promise<void> {
    const { device, format } = this.gpu;

    const module = await createShaderModule(device, shaderSource, 'scene.wgsl');

    this.uniformBuffer = device.createBuffer({
      label: 'uniforms',
      size: UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.pipeline = device.createRenderPipeline({
      label: 'scene-pipeline',
      layout: 'auto',
      vertex: { module, entryPoint: 'vs_main' },
      fragment: {
        module,
        entryPoint: 'fs_main',
        targets: [{ format }],
      },
      primitive: { topology: 'triangle-list' },
    });

    this.bindGroup = device.createBindGroup({
      label: 'scene-bindgroup',
      layout: this.pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
    });
  }

  render(state: FrameState): void {
    const { device, context } = this.gpu;

    packUniforms(this.uniformData, state);
    device.queue.writeBuffer(this.uniformBuffer, 0, this.uniformData);

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.draw(3); // full-screen triangle
    pass.end();

    device.queue.submit([encoder.finish()]);
  }
}
