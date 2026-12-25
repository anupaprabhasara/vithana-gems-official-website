import "server-only";

// Input is validated with Zod first. These rules are the last line of defence
// for writes that bypass the forms, such as scripts.

/** A positive whole number of minor units, or null when unknown. */
export const positiveUnits = {
  type: Number,
  default: null,
  validate: {
    validator: (value: number | null) =>
      value === null || (Number.isSafeInteger(value) && value > 0),
    message: "{PATH} must be a positive safe integer",
  },
};

export const optionalText = { type: String, default: null };

export const revision = { type: Number, required: true, default: 1, min: 1 };

export const slug = {
  type: String,
  required: true,
  match: /^[a-z0-9]+(-[a-z0-9]+)*$/,
};

/** `revision` replaces Mongoose's own version counter. */
export const schemaOptions = {
  timestamps: true,
  versionKey: false,
  strict: "throw",
} as const;
