import test, { mock } from "node:test";
import assert from "node:assert/strict";

const stored = new Map();

mock.module("cloudinary", {
  exports: {
    v2: {
      config() {},
      uploader: {
        upload_stream(options, done) {
          return {
            end(buffer) {
              const id = `${options.folder}/${options.public_id}`;
              stored.set(id, buffer.toString());
              done(null, { secure_url: `https://cdn.test/${id}` });
            },
          };
        },
      },
    },
  },
});
Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test" });

const { uploadSchoolLogo } = await import("./cloudinary.js");

test("each school keeps its own logo, and a new upload replaces only its own", async () => {
  const first = await uploadSchoolLogo(Buffer.from("first"), "default");
  const second = await uploadSchoolLogo(Buffer.from("second"), "sch_b");
  assert.notEqual(first.secure_url, second.secure_url);
  await uploadSchoolLogo(Buffer.from("second again"), "sch_b");
  assert.deepEqual([...stored.values()], ["first", "second again"]);
  // The old shared file must never be written again, even for the school called "default".
  assert.ok(![...stored.keys()].includes("sirius/schools/default-logo"));
});

test("a logo upload without a school is refused", () => {
  assert.throws(() => uploadSchoolLogo(Buffer.from("x")), /school is required/);
});
