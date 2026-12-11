import z from "zod";

export const Registerschema = z.object({
  name: z.string().min(3, "Name must contain 3 letters"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password should be minimum of 8 characters"),
  confirmPassword: z.string().min(8, "Please confirm your password")
}).refine(data => data.password === data.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match"
});
