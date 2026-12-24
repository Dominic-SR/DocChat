import 'express-serve-static-core';

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: {
      id: number;
      email: string;
      name: string;
    };
  }
}
