import Joi from "joi";

const REQUIRED = "Please fill in all the required fields.";

// Payment Gateway Validation Schema
export const paymentSchema = Joi.object({
  agreedToTerms: Joi.boolean()
    .valid(true)
    .required()
    .messages({
      "any.only": "Please accept the Terms & Conditions to continue.",
      "any.required": REQUIRED,
      "boolean.base": "Please accept the Terms & Conditions to continue.",
    }),
});