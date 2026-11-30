const mongoose = require('mongoose');
const Experience = require('../models/Experience');

const httpsUrl = (value, host) => {
  if (!value) return true;
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && (!host || url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
};

const linkProblem = ({ companyLogo, contactLinkedIn, contactEmail }) => {
  if (!httpsUrl(companyLogo)) return 'Logo URL must start with https://.';
  if (!httpsUrl(contactLinkedIn, 'linkedin.com')) return 'LinkedIn must be a https://linkedin.com link.';
  if (contactEmail && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(String(contactEmail))) return 'Contact email is not valid.';
  return null;
};

const present = (experience, userId) => {
  const { bookmarkedBy = [], ...rest } = experience.toObject ? experience.toObject() : experience;
  return { ...rest, bookmarked: bookmarkedBy.some((id) => String(id) === String(userId)) };
};

// Create a new experience (interview, internship, or research)
const createExperience = async (req, res) => {
  try {
    const {
      type,
      company,
      role,
      startDate,
      endDate,
      outcome,
      description,
      companyLogo,
      rating,
      sentiment,
      interviewQuestions,
      advice,
      contactEmail,
      contactPhone,
      contactLinkedIn,
    } = req.body;
    const userId = req.user.id;

    if (!type || !company || !role || !startDate) {
      return res.status(400).json({
        error: true,
        message: 'Please provide type, company, role, and start date.',
      });
    }

    if (!['interview', 'internship', 'research'].includes(type)) {
      return res.status(400).json({
        error: true,
        message: 'Type must be interview, internship, or research.',
      });
    }

    const problem = linkProblem({ companyLogo, contactLinkedIn, contactEmail });
    if (problem) {
      return res.status(400).json({ error: true, message: problem });
    }

    const experience = new Experience({
      user: userId,
      type,
      company,
      role,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : null,
      outcome: outcome || '',
      description: description || '',
      companyLogo: companyLogo || '',
      rating: rating ? Math.min(5, Math.max(1, Number(rating))) : null,
      sentiment: sentiment || '',
      interviewQuestions: interviewQuestions || '',
      advice: advice || '',
      contactEmail: contactEmail || '',
      contactPhone: contactPhone || '',
      contactLinkedIn: contactLinkedIn || '',
    });

    await experience.save();

    res.status(201).json({
      error: false,
      message: 'Experience added successfully.',
      data: present(experience, userId),
    });
  } catch (error) {
    console.error('Create experience error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to add experience.',
    });
  }
};

// Get all experiences for the current user
const getMyExperiences = async (req, res) => {
  try {
    const userId = req.user.id;

    const experiences = await Experience.find({ user: userId })
      .sort({ createdAt: -1, startDate: -1 })
      .lean();

    res.status(200).json({
      error: false,
      data: experiences.map((e) => present(e, userId)),
    });
  } catch (error) {
    console.error('Get experiences error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to fetch experiences.',
    });
  }
};

// Get all experiences from all members (shared view for dashboard)
const getAllExperiences = async (req, res) => {
  try {
    const experiences = await Experience.find()
      .sort({ createdAt: -1, startDate: -1 })
      .populate('user', 'firstName lastName')
      .lean();

    res.status(200).json({
      error: false,
      data: experiences.map((e) => present(e, req.user.id)),
    });
  } catch (error) {
    console.error('Get all experiences error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to fetch experiences.',
    });
  }
};

// Update an experience (only if owned by user)
const updateExperience = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      type,
      company,
      role,
      startDate,
      endDate,
      outcome,
      description,
      companyLogo,
      rating,
      sentiment,
      interviewQuestions,
      advice,
      contactEmail,
      contactPhone,
      contactLinkedIn,
    } = req.body;
    const userId = req.user.id;

    const experience = mongoose.isValidObjectId(id) ? await Experience.findOne({ _id: id, user: userId }) : null;
    if (!experience) {
      return res.status(404).json({
        error: true,
        message: 'Experience not found.',
      });
    }

    const problem = linkProblem({ companyLogo, contactLinkedIn, contactEmail });
    if (problem) {
      return res.status(400).json({ error: true, message: problem });
    }

    if (type) experience.type = type;
    if (company) experience.company = company;
    if (role) experience.role = role;
    if (startDate) experience.startDate = new Date(startDate);
    if (endDate !== undefined) experience.endDate = endDate ? new Date(endDate) : null;
    if (outcome !== undefined) experience.outcome = outcome || '';
    if (description !== undefined) experience.description = description || '';
    if (companyLogo !== undefined) experience.companyLogo = companyLogo || '';
    if (rating !== undefined) experience.rating = rating ? Math.min(5, Math.max(1, Number(rating))) : null;
    if (sentiment !== undefined) experience.sentiment = sentiment || '';
    if (interviewQuestions !== undefined) experience.interviewQuestions = interviewQuestions || '';
    if (advice !== undefined) experience.advice = advice || '';
    if (contactEmail !== undefined) experience.contactEmail = contactEmail || '';
    if (contactPhone !== undefined) experience.contactPhone = contactPhone || '';
    if (contactLinkedIn !== undefined) experience.contactLinkedIn = contactLinkedIn || '';

    await experience.save();

    res.status(200).json({
      error: false,
      message: 'Experience updated successfully.',
      data: present(experience, userId),
    });
  } catch (error) {
    console.error('Update experience error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to update experience.',
    });
  }
};

// Toggle bookmark for an experience (any authenticated member)
const toggleBookmark = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!mongoose.isValidObjectId(id) || !(await Experience.exists({ _id: id }))) {
      return res.status(404).json({
        error: true,
        message: 'Experience not found.',
      });
    }

    const alreadyBookmarked = Boolean(await Experience.exists({ _id: id, bookmarkedBy: userId }));
    await Experience.updateOne(
      { _id: id },
      alreadyBookmarked ? { $pull: { bookmarkedBy: userId } } : { $addToSet: { bookmarkedBy: userId } }
    );

    res.status(200).json({
      error: false,
      data: {
        id,
        bookmarked: !alreadyBookmarked,
      },
    });
  } catch (error) {
    console.error('Toggle bookmark error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to update bookmark.',
    });
  }
};

// Delete an experience (only if owned by user)
const deleteExperience = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const experience = mongoose.isValidObjectId(id) ? await Experience.findOneAndDelete({ _id: id, user: userId }) : null;
    if (!experience) {
      return res.status(404).json({
        error: true,
        message: 'Experience not found.',
      });
    }

    res.status(200).json({
      error: false,
      message: 'Experience deleted successfully.',
    });
  } catch (error) {
    console.error('Delete experience error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to delete experience.',
    });
  }
};

module.exports = {
  createExperience,
  getMyExperiences,
  getAllExperiences,
  updateExperience,
  deleteExperience,
  toggleBookmark,
};
