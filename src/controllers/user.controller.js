import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";
const generateAccessAndRefreshToken = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong when creating access and refresh token "
    );
  }
};

const registerUser = asyncHandler(async (req, res) => {
  // get data from request body
  const { userName, fullName, email, password } = req.body;
  //console.log(userName, fullName, email, password);

  // add validation as needed here

  if (
    [userName, fullName, email, password].some((filed) => {
      return filed.trim() === "";
    })
  ) {
    throw new ApiError(400, "All filed are required");
  }

  // check if user already existed in database : userName and email

  const existedUser = await User.findOne({
    $or: [{ userName }, { email }],
  });

  if (existedUser) {
    throw new ApiError(409, "User already exist with email or userName");
  }

  // check image and avatar has or not

  let avatarLocalPath;
  let coverImageLocalPath;
  console.log(req.files?.avatar, "req.files?.avatar-----------------");

  if (
    req.files &&
    Array.isArray(req.files.avatar) &&
    req.files.avatar.length > 0
  ) {
    avatarLocalPath = req.files?.avatar[0]?.path;
  }
  if (
    req.files &&
    Array.isArray(req.files) &&
    req.files.coverImage.length > 0
  ) {
    coverImageLocalPath = req.files?.coverImage[0]?.path;
  }

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar is required from local");
  }

  // upload image to cloudinary

  const avatarResponse = await uploadOnCloudinary(avatarLocalPath);
  const coverImageResponse = await uploadOnCloudinary(coverImageLocalPath);
  if (!avatarResponse) {
    throw new ApiError(400, "Avatar is required on cloudinary");
  }
  // extract image url from cloudinary response;

  // create user object
  const newUser = {
    userName: userName.toLowerCase(),
    fullName,
    email,
    avatar: avatarResponse.url,
    coverImage: coverImageResponse?.url || "",
    password,
  };

  //create an entry in database for the new user

  const user = await User.create(newUser);
  // check for user creation
  // remove password and refreshToken from user object before sending response

  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );
  if (!createdUser) {
    throw new ApiError(500, "User not created try again some time later ");
  }

  // end send respond with success message

  return res
    .status(201)
    .json(new ApiResponse(200, createdUser, "User created successfully"));
});

const logInUser = asyncHandler(async (req, res) => {
  // req body -> data ;
  const { email, userName, password } = req.body;

  // userName or email  have on req body
  if (!(userName || email))
    throw new ApiError(400, "UserName or Email is required");

  // find the user
  const user = await User.findOne({
    $or: [{ userName }, { email }],
  });
  if (!user) {
    throw new ApiError(404, "User dose not exist");
  }
  // check password
  const isPasswordValid = await user.isPasswordCorrect(password);
  if (!isPasswordValid) throw new ApiError(401, "Invalid user credentials");
  // access and refresh token set
  const { accessToken, refreshToken } = await generateAccessAndRefreshToken(
    user._id
  );
  // send cookies
  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );
  const options = {
    httpOnly: true,
    secure: false,
  };
  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        { user: logInUser, accessToken, refreshToken },
        "User Logged in successfully"
      )
    );
});

const LogOutUser = asyncHandler(async (req, res) => {
  const { _id } = req.user;
  const user = await User.findByIdAndUpdate(
    _id,
    {
      $set: {
        refreshToken: undefined,
      },
    },
    {
      new: true,
    }
  );
  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged out successfully"));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken =
    req.cookies.refreshToken || req.body.refreshToken;
  if (!incomingRefreshToken) {
    throw new ApiError(401, "Unauthorized Request");
  }
  try {
    const decodedToken = jwt.verify(
      incomingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );
    const user = await User.findById(decodedToken?._id);
    if (user) {
      throw new ApiError(401, "Invalid Refresh token ");
    }
    if (user?.refreshToken !== incomingRefreshToken) {
      throw new ApiError(401, "Refresh token is expired or used ");
    }
    const { accessToken, refreshToken } = generateAccessAndRefreshToken(
      user?._id
    );
    const options = {
      httpOnly: true,
      secure: false,
    };
    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", refreshToken, options)
      .json(
        new ApiResponse(
          200,
          { accessToken, refreshToken },
          "New accessToken and refreshToken generated"
        )
      );
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid Refresh token ");
  }
});

const changesCurrentUserPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id);

  const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);
  if (!isPasswordCorrect) {
    throw new ApiError(400, "Invalid Old Password");
  }
  user.password = newPassword;
  await user.save({ validateBeforeSave: false });
  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"));
});

const getCurrentUser = asyncHandler(async (req, res) => {
  const user = req.user;
  return res
    .status(200)
    .json(new ApiResponse(200, user, "Fetch current user successfully"));
});

const updateAccountDetails = asyncHandler(async (req, res) => {
  const { userName, fullName, email } = req.body;
  if (!userName || !fullName || !email) {
    throw new ApiError(400, "ALL filed are required");
  }
  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: { fullName, email, userName },
    },
    { new: true }
  ).select("-password -refreshToken");
  if (!user) {
    throw new ApiError(
      500,
      "Something went wrong when updating account details"
    );
  }
  return res
    .status(200)
    .json(new ApiResponse(200, user, "Account details updated successfully"));
});

const updateUserAvatar = asyncHandler(async (req, res) => {
  const avatarLocalPath = req.file?.path;
  console.log(avatarLocalPath, "avatarLocalPath");

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar is required");
  }
  const avatarResponse = await uploadOnCloudinary(avatarLocalPath);
  if (!avatarResponse.url) {
    throw new ApiError(
      500,
      "something went wrong when uploading avatar try again later"
    );
  }
  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: { avatar: avatarResponse.url },
    },
    { new: true }
  ).select("-password -refreshToken");
  if (!user) {
    throw new ApiError(
      500,
      "something went wrong when updating avatar try again later"
    );
  }
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { newAvatar: user.avatar },
        "Avatar updated successfully"
      )
    );
});

const updateUserCoverImage = asyncHandler(async (req, res) => {
  const coverImageLocalPath = req.file?.path;
  if (!coverImageLocalPath) {
    throw new ApiError(400, "Cover image is required");
  }
  const coverImageResponse = await uploadOnCloudinary(coverImageLocalPath);
  if (!coverImageResponse.url) {
    throw new ApiError(
      500,
      "something went wrong when uploading cover image try again later"
    );
  }
  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: { coverImage: coverImageResponse.url },
    },
    { new: true }
  ).select("-password -refreshToken");
  if (!user) {
    throw new ApiError(
      500,
      "something went wrong when updating avatar try again later"
    );
  }
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { newCoverImage: user.coverImage },
        "Cover image updated successfully"
      )
    );
});

const deleteAccount = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndDelete(req.user?.id);
  if (!user) {
    throw new ApiError(500, "Something went wrong when deleting account");
  }
  return res
    .status(200)
    .clearCookie("accessToken")
    .clearCookie("refreshToken")
    .json(new ApiResponse(200, {}, "Account deleted successfully"));
});

export {
  registerUser,
  logInUser,
  LogOutUser,
  refreshAccessToken,
  changesCurrentUserPassword,
  getCurrentUser,
  updateAccountDetails,
  deleteAccount,
  updateUserAvatar,
  updateUserCoverImage,
};
