const express = require('express');
const router = express.Router();
const { getProjects, createProject, updateProject, deleteProject, getProjectById } = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { createProjectRules, updateProjectRules, projectIdParamRules } = require('../middleware/validators');

router.use(protect);

router.route('/')
    .get(getProjects)
    .post(createProjectRules, createProject);

router.route('/:id')
    .get(projectIdParamRules, getProjectById)
    .put(updateProjectRules, updateProject)
    .delete(projectIdParamRules, deleteProject);

module.exports = router;
