import { Router } from "express";
import {
  changesCurrentUserPassword,
  deleteAccount,
  getCurrentUser,
  logInUser,
  LogOutUser,
  refreshAccessToken,
  registerUser,
  updateAccountDetails,
  updateUserAvatar,
  updateUserCoverImage,
} from "../controllers/user.controller.js";
import { upload } from "../middlewares/multer.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
const router = Router();

router.route("/register").post(
  upload.fields([
    { name: "avatar", maxCount: 1 },
    { name: "coverImage", maxCount: 1 },
  ]),
  registerUser
);
router.route("/login").post(logInUser);
router.route("/refresh-token").post(refreshAccessToken);
// secured routed
router.route("/logout").post(verifyJWT, LogOutUser);
router.route("/change-password").post(verifyJWT, changesCurrentUserPassword);
router.route("/me").post(verifyJWT, getCurrentUser);
router.route("/update-user").post(verifyJWT, updateAccountDetails);
router
  .route("/update-user-avatar")
  .post(upload.single("avatar"), verifyJWT, updateUserAvatar);
router
  .route("/update-user-cover-image")
  .post(upload.single("coverImage"), verifyJWT, updateUserCoverImage);
router.route("/delete-user").delete(verifyJWT, deleteAccount);
export default router;
