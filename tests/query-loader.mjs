export async function resolve(specifier, context, next){
 return next(specifier.replace(/\?v=\d+(?:\.\d+)?$/,''), context);
}
