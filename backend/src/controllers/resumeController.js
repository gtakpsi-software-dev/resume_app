const { Resume, User } = require('../models');
const { findOrCreateCompanies, findOrCreateKeywords } = require('../utils/resumeIngest');
const { streamFileToResponse, readFileToBuffer } = require('../utils/gridfs');
const { extractContactInfo, MAX_PDF_PAGES } = require('../utils/resumeParser');
const { generateEmbeddings } = require('../utils/voyageService');
const { isEnabled } = require('../utils/features');
const { photoUrl } = require('../utils/photoUrl');
const { BROTHER_ROLES, canSeeMember, isBrotherRole } = require('../utils/memberView');
const { isOpenNow } = require('../utils/memberTerm');
const { pledgeClassLabel, pledgeClassOrder } = require('../utils/pledgeClass');
const { GRAD_TERMS, graduationOrder } = require('../utils/graduation');
const { clean, parseYear, classStatus, keywordMatch, fuse, cosineSimilarity, countBy, byCountThenName } = require('../utils/resumeSearch');
const mongoose = require('mongoose');
const pdfParse = require('pdf-parse');

const VECTOR_HITS = 30;
const VECTOR_SCORE_GAP = 0.05;

const closeToBest = (hits) => {
  const best = hits[0]?.score ?? 0;
  return hits.filter((h) => h.score >= best - VECTOR_SCORE_GAP).slice(0, VECTOR_HITS).map((h) => h.id);
};

const vectorRanking = async (q) => {
  let embedding;
  try {
    [embedding] = (await generateEmbeddings(q)) || [];
  } catch {
    return null;
  }
  if (!embedding) return null;

  try {
    const hits = await Resume.aggregate([
      { $vectorSearch: { index: 'vector_index', path: 'embedding', queryVector: embedding, numCandidates: 200, limit: 100 } },
      { $match: { isActive: true } },
      { $project: { _id: 1, score: { $meta: 'vectorSearchScore' } } },
    ]);
    return closeToBest(hits.map((h) => ({ id: String(h._id), score: h.score })));
  } catch (error) {
    const message = error.message || '';
    const atlasUnavailable = ['$vectorSearch', 'vector_index', 'not enabled', 'Unrecognized pipeline stage'].some((m) =>
      message.includes(m)
    );
    if (!atlasUnavailable) return null;
  }

  const embedded = await Resume.find({ isActive: true, embedding: { $exists: true, $ne: [] } }).select('embedding').lean();
  return closeToBest(
    embedded
      .map((r) => ({ id: String(r._id), score: (1 + cosineSimilarity(embedding, r.embedding)) / 2 }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
  );
};

const GROUPS = ['brothers', 'pledges'];

const GROUP_ROLES = { brothers: BROTHER_ROLES, pledges: ['pledge'] };

const MEMBER_FIELDS =
  'firstName lastName altName email role isActive photo pledgeClass standing graduation directory.major directory.phone directory.linkedin oneOnOneOptIn';

const loadGroup = async (group, viewer, now) => {
  const members = (await User.find({ isActive: true, role: { $in: GROUP_ROLES[group] } }).select(MEMBER_FIELDS).lean()).filter(
    (member) => canSeeMember(viewer, member, now)
  );
  const unowned = group === 'brothers' && isBrotherRole(viewer.role) ? [{ owner: null }] : [];
  const resumes = await Resume.find({ isActive: true, $or: [{ owner: { $in: members.map((m) => m._id) } }, ...unowned] })
    .select('-rawText -embedding')
    .populate('companies', 'name')
    .populate('keywords', 'name')
    .lean();
  return { members, resumes };
};

const resumeShown = (resume, viewer) =>
  resume.listed !== false || viewer.role === 'admin' || String(resume.owner) === String(viewer.id);

const tagsOf = (resume) => ({
  companies: (resume?.companies || []).map((c) => clean(c.name)).filter(Boolean),
  keywords: (resume?.keywords || []).map((k) => clean(k.name)).filter(Boolean),
});

const memberEntry = (member, resume, now) => {
  const year = member.graduation?.year || parseYear(resume?.graduationYear);
  return {
    id: resume ? String(resume._id) : `member-${member._id}`,
    resumeId: resume ? String(resume._id) : null,
    name: `${member.firstName} ${member.lastName}`,
    altName: member.altName || null,
    major: clean(member.directory?.major || resume?.major),
    graduationYear: year ? String(year) : '',
    year,
    pledgeClass: pledgeClassLabel(member.pledgeClass),
    pcOrder: pledgeClassOrder(member.pledgeClass),
    gradOrder: graduationSortKey(member.graduation, year),
    standing: member.standing || null,
    ...tagsOf(resume),
    email: resume?.email || member.email || '',
    phone: member.directory?.phone || resume?.phone || '',
    linkedin: member.directory?.linkedin || resume?.linkedin || '',
    photoUrl: photoUrl(member),
    ownerId: String(member._id),
    openToOneOnOnes: isBrotherRole(member.role) ? isOpenNow(member, now) : null,
  };
};

const unownedEntry = (doc, year) => ({
  id: String(doc._id),
  resumeId: String(doc._id),
  name: doc.name,
  major: clean(doc.major),
  graduationYear: clean(doc.graduationYear),
  year,
  pledgeClass: null,
  pcOrder: 0,
  gradOrder: graduationSortKey(null, year),
  standing: null,
  ...tagsOf(doc),
  email: doc.email || '',
  phone: doc.phone || '',
  linkedin: doc.linkedin || '',
  photoUrl: null,
  ownerId: null,
  openToOneOnOnes: null,
});

const directoryEntries = ({ members, resumes }, viewer, now) => {
  const byOwner = new Map(resumes.filter((r) => r.owner && resumeShown(r, viewer)).map((r) => [String(r.owner), r]));
  const unowned = resumes
    .filter((r) => !r.owner)
    .map((doc) => ({ doc, year: parseYear(doc.graduationYear) }))
    .filter(({ year }) => classStatus(year, now) === 'student')
    .map(({ doc, year }) => unownedEntry(doc, year));
  return [...members.map((m) => memberEntry(m, byOwner.get(String(m._id)), now)), ...unowned];
};

const pledgeClassFacet = (resumes) => {
  const order = new Map(resumes.filter((r) => r.pledgeClass).map((r) => [r.pledgeClass, r.pcOrder]));
  return countBy(resumes, (r) => [r.pledgeClass || '']).sort((a, b) => (order.get(b.value) || 0) - (order.get(a.value) || 0));
};

const SORTS = ['relevance', 'name', 'pc', 'graduation'];

const graduationSortKey = (graduation, resumeYear) => {
  const exact = graduationOrder(graduation);
  if (exact) return exact;
  return resumeYear ? resumeYear * GRAD_TERMS.length + 0.5 : 0;
};

const missingLast = (a, b) => (a ? 0 : 1) - (b ? 0 : 1);

const listParam = (value) => new Set(String(value || '').split(',').map((v) => v.trim()).filter(Boolean));

const searchResumes = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 200);
    const filters = {
      major: listParam(req.query.major),
      graduationYear: listParam(req.query.graduationYear),
      pledgeClass: listParam(req.query.pledgeClass),
    };
    const requestedSort = req.query.sort === 'class' ? 'graduation' : req.query.sort;
    const sort = SORTS.includes(requestedSort) && (requestedSort !== 'relevance' || q) ? requestedSort : q ? 'relevance' : 'name';
    const group = GROUPS.includes(req.query.group) ? req.query.group : 'brothers';

    const now = new Date();
    const resumes = directoryEntries(await loadGroup(group, req.user, now), req.user, now);

    let mode = 'browse';
    let candidates = resumes;
    const scores = new Map();
    const reasons = new Map();

    if (q) {
      const matches = resumes.map((r) => ({ id: r.id, match: keywordMatch(r, q) })).filter((h) => h.match);
      const complete = matches.filter((h) => h.match.complete);
      const keywordHits = (complete.length ? complete : matches).sort((a, b) => b.match.score - a.match.score);
      keywordHits.forEach((h) => reasons.set(h.id, h.match.reasons));

      const vectorIds = (await isEnabled('semanticSearch', req.user)) ? await vectorRanking(q).catch(() => null) : null;
      mode = vectorIds ? 'hybrid' : 'keyword';
      (vectorIds || []).forEach((id) => !reasons.has(id) && reasons.set(id, ['Similar experience']));

      fuse([keywordHits.map((h) => h.id), vectorIds || []]).forEach((score, id) => scores.set(id, score));
      candidates = resumes.filter((r) => scores.has(r.id));
    }

    const passes = (r, except) =>
      (except === 'major' || !filters.major.size || filters.major.has(r.major)) &&
      (except === 'graduationYear' || !filters.graduationYear.size || filters.graduationYear.has(String(r.year))) &&
      (except === 'pledgeClass' || !filters.pledgeClass.size || filters.pledgeClass.has(r.pledgeClass));

    const facets = {
      majors: countBy(candidates.filter((r) => passes(r, 'major')), (r) => [r.major]).sort(byCountThenName),
      graduationYears: countBy(candidates.filter((r) => passes(r, 'graduationYear')), (r) => [r.year ? String(r.year) : ''])
        .sort((a, b) => b.value.localeCompare(a.value)),
      pledgeClasses: pledgeClassFacet(candidates.filter((r) => passes(r, 'pledgeClass'))),
    };

    const byName = (a, b) => a.name.localeCompare(b.name);
    const comparators = {
      relevance: (a, b) => (scores.get(b.id) || 0) - (scores.get(a.id) || 0) || byName(a, b),
      name: byName,
      pc: (a, b) => missingLast(a.pcOrder, b.pcOrder) || (b.pcOrder || 0) - (a.pcOrder || 0) || byName(a, b),
      graduation: (a, b) => missingLast(a.gradOrder, b.gradOrder) || (a.gradOrder || 0) - (b.gradOrder || 0) || byName(a, b),
    };

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const data = candidates
      .filter((r) => passes(r))
      .sort(comparators[sort])
      .map(({ year, pcOrder, gradOrder, ...r }) => {
        const pdfUrl = r.resumeId ? `${baseUrl}/api/resumes/${r.resumeId}/file` : null;
        const score = scores.get(r.id);
        return {
          ...r,
          pdfUrl,
          signedPdfUrl: pdfUrl,
          score: score ? Math.round(score * 10000) / 10000 : null,
          reasons: reasons.get(r.id) || [],
        };
      });

    res.status(200).json({ error: false, count: data.length, group, mode, data, facets });
  } catch (error) {
    console.error('Resume search error:', error);
    res.status(500).json({ error: true, message: 'Error searching resumes.' });
  }
};

const visibleTo = (user) => (user.role === 'admin' ? {} : { $or: [{ listed: { $ne: false } }, { owner: user.id }] });

const ownerVisible = async (viewer, ownerId) => {
  if (viewer.role !== 'pledge') return true;
  if (!ownerId) return false;
  const owner = await User.findById(ownerId).select('role isActive oneOnOneOptIn').lean();
  return canSeeMember(viewer, owner);
};

const getResumeFile = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: true, message: 'Invalid resume ID.' });
    }
    const resume = await Resume.findOne({ _id: id, isActive: true, ...visibleTo(req.user) }).select('fileId name owner').lean();
    if (!resume || !resume.fileId || !(await ownerVisible(req.user, resume.owner))) {
      return res.status(404).json({ error: true, message: 'Resume or file not found.' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Security-Policy', 'sandbox');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${(resume.name || 'resume').replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf"`);
    await streamFileToResponse(resume.fileId, res);
  } catch (error) {
    console.error('Get resume file error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: true, message: 'Error retrieving file.' });
    }
  }
};

// Get resume by ID
const getResumeById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: true, message: 'Invalid resume ID.' });
    }

    const resume = await Resume.findOne({ _id: id, isActive: true, ...visibleTo(req.user) })
      .populate('companies', 'name')
      .populate('keywords', 'name')
      .populate('owner', 'firstName lastName email');

    if (!resume || !(await ownerVisible(req.user, resume.owner?._id))) {
      return res.status(404).json({ error: true, message: 'Resume not found.' });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const pdfUrl = resume.fileId ? `${baseUrl}/api/resumes/${resume._id}/file` : null;
    const formattedResume = {
      id: resume._id,
      name: resume.name,
      major: resume.major,
      graduationYear: resume.graduationYear,
      email: resume.email || '',
      phone: resume.phone || '',
      linkedin: resume.linkedin || '',
      pdfUrl,
      companies: resume.companies ? resume.companies.map(c => c.name) : [],
      keywords: resume.keywords ? resume.keywords.map(k => k.name) : [],
      ...(req.user.role === 'admin' && {
        uploader: resume.uploadedBy ? { id: resume.uploadedBy } : null,
        owner: resume.owner
          ? { id: resume.owner._id, name: `${resume.owner.firstName} ${resume.owner.lastName}`, email: resume.owner.email }
          : null,
      }),
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt
    };

    res.status(200).json({
      error: false,
      data: formattedResume
    });
  } catch (error) {
    console.error('Get resume error:', error);
    res.status(500).json({ error: true, message: 'Error retrieving resume.' });
  }
};

const toList = (value) =>
  (Array.isArray(value) ? value : value.split(','))
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);

const updateResume = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const { name, major, graduationYear, email, phone, linkedin, companies, keywords } = req.body;

    const badList = [companies, keywords].some((v) => v !== undefined && v !== null && typeof v !== 'string' && !Array.isArray(v));
    const badText = [name, major, email, phone, linkedin].some((v) => v !== undefined && v !== null && typeof v !== 'string');
    if (badList || badText) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(400).json({ error: true, message: 'Invalid resume fields.' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(400).json({ error: true, message: 'Invalid resume ID.' });
    }

    // Find the resume
    const resume = await Resume.findOne({ _id: id, isActive: true }).session(session);

    if (!resume) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(404).json({ error: true, message: 'Resume not found.' });
    }

    // Check if the user has permission to update this resume
    if (req.user.role !== 'admin' && resume.uploadedBy !== req.user.id) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(403).json({ error: true, message: 'Permission denied.' });
    }

    // Update resume fields
    if (name) resume.name = name;
    if (major) resume.major = major;
    if (graduationYear) resume.graduationYear = graduationYear;

    if (email !== undefined) resume.email = email || '';
    if (phone !== undefined) resume.phone = phone || '';
    if (linkedin !== undefined) resume.linkedin = linkedin || '';
    
    // Update companies if provided
    if (companies) {
      const companyList = toList(companies);
      const companyObjects = await findOrCreateCompanies(companyList);
      resume.companies = companyObjects.map(c => c._id);
    }

    // Update keywords if provided
    if (keywords) {
      const keywordList = toList(keywords);
      const keywordObjects = await findOrCreateKeywords(keywordList);
      resume.keywords = keywordObjects.map(k => k._id);
    }

    await resume.save({ session });

    // Commit transaction
    await session.commitTransaction();
    await session.endSession();

    // Reload with populated fields
    const updatedResume = await Resume.findById(resume._id)
      .populate('companies', 'name')
      .populate('keywords', 'name');

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const pdfUrl = updatedResume.fileId ? `${baseUrl}/api/resumes/${updatedResume._id}/file` : null;
    const formattedResume = {
      id: updatedResume._id,
      name: updatedResume.name,
      major: updatedResume.major,
      graduationYear: updatedResume.graduationYear,
      email: updatedResume.email || '',
      phone: updatedResume.phone || '',
      linkedin: updatedResume.linkedin || '',
      pdfUrl,
      companies: updatedResume.companies ? updatedResume.companies.map(c => c.name) : [],
      keywords: updatedResume.keywords ? updatedResume.keywords.map(k => k.name) : []
    };

    res.status(200).json({
      error: false,
      message: 'Resume updated successfully.',
      data: formattedResume
    });
  } catch (error) {
    await session.abortTransaction();
    await session.endSession();
    console.error('Resume update error:', error);
    res.status(500).json({ error: true, message: 'Error updating resume.' });
  }
};

// Delete resume (soft delete)
const deleteResume = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(400).json({ error: true, message: 'Invalid resume ID.' });
    }

    // Find the resume
    const resume = await Resume.findOne({ _id: id, isActive: true }).session(session);

    if (!resume) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(404).json({ error: true, message: 'Resume not found.' });
    }

    // Check if the user has permission to delete this resume
    if (req.user.role !== 'admin' && resume.uploadedBy !== req.user.id) {
      await session.abortTransaction();
      await session.endSession();
      return res.status(403).json({ error: true, message: 'Permission denied.' });
    }
    
    // Soft delete the resume (keep file for delayed cleanup)
    resume.isActive = false;
    resume.deletedAt = new Date();
    await resume.save({ session });
    
    // Commit transaction
    await session.commitTransaction();
    await session.endSession();

    res.status(200).json({
      error: false,
      message: 'Resume deleted successfully.'
    });
  } catch (error) {
    // Roll back transaction on error
    await session.abortTransaction();
    await session.endSession();

    console.error('Resume delete error:', error);
    res.status(500).json({ error: true, message: 'Error deleting resume.' });
  }
};

const backfillResumeContacts = async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: true, message: 'Permission denied. Admin access required.' });
    }

    const resumes = await Resume.find({ isActive: true, owner: null })
      .select('name fileId email phone linkedin')
      .lean();

    let scanned = 0;
    let updated = 0;
    let skipped = 0;
    const failures = [];

    for (const resume of resumes) {
      scanned += 1;
      const hasAllContactInfo = resume.email && resume.phone && resume.linkedin;
      if (hasAllContactInfo || !resume.fileId) {
        skipped += 1;
        continue;
      }

      try {
        const pdfBuffer = await readFileToBuffer(resume.fileId);
        const parsed = await pdfParse(pdfBuffer, { max: MAX_PDF_PAGES });
        const contact = extractContactInfo(parsed.text || '');

        const updates = {};
        if (!resume.email && contact.email) updates.email = contact.email;
        if (!resume.phone && contact.phone) updates.phone = contact.phone;
        if (!resume.linkedin && contact.linkedin) updates.linkedin = contact.linkedin;

        if (Object.keys(updates).length > 0) {
          await Resume.updateOne({ _id: resume._id }, { $set: updates });
          updated += 1;
        } else {
          skipped += 1;
        }
      } catch (error) {
        failures.push({
          id: resume._id,
          name: resume.name || 'Unknown',
          message: error.message,
        });
      }
    }

    return res.status(200).json({
      error: false,
      message: 'Contact backfill completed.',
      data: {
        scanned,
        updated,
        skipped,
        failed: failures.length,
        failures: failures.slice(0, 25),
      },
    });
  } catch (error) {
    console.error('Backfill resume contacts error:', error);
    return res.status(500).json({ error: true, message: 'Error backfilling resume contacts.' });
  }
};

module.exports = {
  searchResumes,
  getResumeById,
  getResumeFile,
  updateResume,
  deleteResume,
  backfillResumeContacts,
};
