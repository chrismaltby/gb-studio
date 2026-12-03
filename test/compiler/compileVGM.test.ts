import fs from "fs-extra";
import os from "os";
import Path from "path";
import { compileVGM } from "lib/compiler/sounds/compileVGM";

type VGMCommand = [number, number] | "wait";

// Build a minimal VGM 1.61 file from a list of [register, value] writes
// (register is the GB address, e.g. 0x1A for NR30) and "wait" frame
// breaks, followed by one final wait
const buildVGM = (writes: VGMCommand[]) => {
  const header = Buffer.alloc(0x100);
  header.write("Vgm ", 0, "ascii");
  header.writeUInt32LE(0x161, 0x08);
  // Data offset is relative to 0x34
  header.writeUInt32LE(0x100 - 0x34, 0x34);
  const commands: number[] = [];
  for (const write of writes) {
    if (write === "wait") {
      commands.push(0x70);
    } else {
      commands.push(0xb3, write[0] - 0x10, write[1]);
    }
  }
  commands.push(0x70, 0x66);
  return Buffer.concat([header, Buffer.from(commands)]);
};

describe("compileVGM", () => {
  let tmpDir = "";

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(Path.join(os.tmpdir(), "gbs-vgm-"));
  });

  afterEach(async () => {
    await fs.remove(tmpDir);
  });

  const compile = async (writes: VGMCommand[]) => {
    const filename = Path.join(tmpDir, "sfx.vgm");
    await fs.writeFile(filename, buildVGM(writes));
    return compileVGM(filename);
  };

  test("compiles wave channel (NR30-NR34) writes as CH3 instructions", async () => {
    const result = await compile([
      [0x1a, 0x80], // NR30
      [0x1b, 0x00], // NR31
      [0x1c, 0x20], // NR32
      [0x1d, 0xd6], // NR33
      [0x1e, 0x86], // NR34
    ]);
    expect(result.output).toBe(
      "0x01,0b11111010,0x80,0x00,0x20,0xD6,0x86,\n1,0b00000111",
    );
    expect(result.channelMuteMask).toBe(0b0100);
  });

  test("compiles pulse channel 2 (NR21-NR24) writes as CH2 instructions", async () => {
    const result = await compile([
      [0x16, 0x80], // NR21
      [0x17, 0xf0], // NR22
      [0x18, 0x00], // NR23
      [0x19, 0x87], // NR24
    ]);
    expect(result.output).toBe(
      "0x01,0b01111001,0x80,0xF0,0x00,0x87,\n1,0b00000111",
    );
    expect(result.channelMuteMask).toBe(0b0010);
  });

  test("keeps CH2 and CH3 writes in the same frame on separate channels", async () => {
    const result = await compile([
      [0x19, 0x87], // NR24
      [0x1a, 0x80], // NR30
      [0x1e, 0x86], // NR34
    ]);
    expect(result.output).toBe(
      "0x02,0b00001001,0x87,0b10001010,0x80,0x86,\n1,0b00000111",
    );
    expect(result.channelMuteMask).toBe(0b0110);
  });

  test("keeps CH3 setup and updates written in frames without NR34", async () => {
    const wave = [
      0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x01, 0x23, 0x45, 0x67,
      0x89, 0xab, 0xcd, 0xef,
    ];
    const result = await compile([
      ...wave.map((value, i): VGMCommand => [0x30 + i, value]), // Wave RAM
      [0x1a, 0x80], // NR30
      [0x1b, 0x00], // NR31
      [0x1c, 0x20], // NR32
      [0x1d, 0xd6], // NR33
      "wait",
      [0x1e, 0x86], // NR34
      "wait",
      [0x1c, 0x40], // NR32
    ]);
    expect(result.output).toBe(
      "0x02,0b00000101,0x01,0x23,0x45,0x67,0x89,0xAB,0xCD,0xEF,0x01,0x23,0x45,0x67,0x89,0xAB,0xCD,0xEF,0b11110010,0x80,0x00,0x20,0xD6,\n" +
        "0x01,0b00001010,0x86,\n" +
        "0x01,0b00100010,0x40,\n" +
        "1,0b00000111",
    );
    expect(result.channelMuteMask).toBe(0b0100);
  });

  test("still drops pulse and noise channel writes in frames without NRx4", async () => {
    const result = await compile([
      [0x12, 0xf0], // NR12
      [0x17, 0xf0], // NR22
      [0x21, 0xf0], // NR42
    ]);
    expect(result.output).toBe("0x00,\n1,0b00000111");
    expect(result.channelMuteMask).toBe(0);
  });

  test("ignores writes to the unused register between CH3 and CH4", async () => {
    const result = await compile([[0x1f, 0xff]]);
    expect(result.output).toBe("0x00,\n1,0b00000111");
    expect(result.channelMuteMask).toBe(0);
  });
});
