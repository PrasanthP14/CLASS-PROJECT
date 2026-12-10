const errormiddleware=(err,req,res,_next)=>{
    let statuscode=err.statusCode || 500;
    if (err.name === "ValidationError" || err.name === "CastError") statuscode = 400;
    if (err.code === 11000) statuscode = 409;
    res.status(statuscode).json({
        success:false,
        message: statuscode === 500 ? "Internal server error" : err.message
    })
}
module.exports=errormiddleware;