import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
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

  if (req.files && Array.isArray(req.files) && req.files.avatar.length > 0) {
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
    throw new ApiError(400, "Avatar is required");
  }

  // upload image to cloudinary

  const avatarResponse = await uploadOnCloudinary(avatarLocalPath);
  const coverImageResponse = await uploadOnCloudinary(coverImageLocalPath);
  if (!avatarResponse) {
    throw new ApiError(400, "Avatar is required");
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

export { registerUser };
